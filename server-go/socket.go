package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

// Tiempo real: presencia, movimiento y acciones entre dos personas.

type message struct {
	Type      string  `json:"type"`
	Room      string  `json:"room,omitempty"`
	PlayerID  string  `json:"playerId,omitempty"`
	Token     string  `json:"token,omitempty"`
	X         float64 `json:"x,omitempty"`
	Y         float64 `json:"y,omitempty"`
	Action    string  `json:"action,omitempty"`
	Data      string  `json:"data,omitempty"`
	Character string  `json:"character,omitempty"`
	Error     string  `json:"error,omitempty"`
	Coins     int     `json:"coins,omitempty"`
	SentAt    float64 `json:"sentAt,omitempty"`
}

type hub struct {
	mu          sync.Mutex
	rooms       map[string]map[*websocket.Conn]string
	avatars     map[string]string
	pendingHugs map[string]string
	sessions    sessionKeys
	outboxes    sync.Map // *websocket.Conn -> *outbox
	db          *sql.DB
}

const (
	wsWriteWait  = 5 * time.Second
	wsPingEvery  = 25 * time.Second
	wsPongWait   = 70 * time.Second
	wsQueueLimit = 256
)

// outbox es la fila de salida de una persona. Quien tiene mala conexión llena la suya y se reconecta; no frena a nadie más.
type outbox struct {
	queue chan []byte
	done  chan struct{}
}

func (h *hub) openOutbox(c *websocket.Conn) *outbox {
	o := &outbox{queue: make(chan []byte, wsQueueLimit), done: make(chan struct{})}
	h.outboxes.Store(c, o)
	go func() {
		ping := time.NewTicker(wsPingEvery)
		defer ping.Stop()
		for {
			kind, raw := websocket.TextMessage, []byte(nil)
			select {
			case <-o.done:
				return
			case raw = <-o.queue:
			case <-ping.C:
				kind = websocket.PingMessage
			}
			_ = c.SetWriteDeadline(time.Now().Add(wsWriteWait))
			if c.WriteMessage(kind, raw) != nil {
				_ = c.Close()
				return
			}
		}
	}()
	return o
}

func (h *hub) closeOutbox(c *websocket.Conn, o *outbox) {
	h.outboxes.Delete(c)
	close(o.done)
}

// writeJSON no espera a la red después de entrar a la sala; antes de eso la conexión tiene un solo dueño y escribe directo.
func (h *hub) writeJSON(c *websocket.Conn, value any) error {
	raw, err := json.Marshal(value)
	if err != nil {
		return err
	}
	return h.send(c, raw)
}

func (h *hub) send(c *websocket.Conn, raw []byte) error {
	if o, ok := h.outboxes.Load(c); ok {
		select {
		case o.(*outbox).queue <- raw:
			return nil
		default:
			_ = c.Close()
			return errors.New("outbox full")
		}
	}
	_ = c.SetWriteDeadline(time.Now().Add(wsWriteWait))
	return c.WriteMessage(websocket.TextMessage, raw)
}

var upgrader = websocket.Upgrader{CheckOrigin: func(r *http.Request) bool {
	return requestOriginAllowed(r, os.Getenv("NULLCITY_ALLOWED_ORIGINS"))
}}

// seat es el lugar de una persona en una sala mientras dura su conexión.
type seat struct {
	conn                    *websocket.Conn
	room, player, character string
	limiter                 wsMessageLimiter
}

func (h *hub) ws(w http.ResponseWriter, r *http.Request) {
	c, e := upgrader.Upgrade(w, r, nil)
	if e != nil {
		return
	}
	defer c.Close()
	c.SetReadLimit(4096)
	s, err := h.identify(r.Context(), c)
	var no socketRefusal
	if errors.As(err, &no) {
		_ = h.writeJSON(c, message{Type: string(no)})
		return
	}
	if err != nil {
		// Falla nuestra, no de la persona: se cierra sin rechazo y el cliente vuelve a intentar.
		log.Printf("socket identification failed: %v", err)
		return
	}
	out, ok := h.enter(s)
	if !ok {
		_ = h.writeJSON(c, message{Type: "room-full"})
		return
	}
	defer h.closeOutbox(c, out)
	defer h.leave(s)
	// El navegador contesta los pings aunque la pestaña esté oculta: sin respuesta, la conexión ya no existe.
	alive := func(string) error { return c.SetReadDeadline(time.Now().Add(wsPongWait)) }
	_ = alive("")
	c.SetPongHandler(alive)
	h.broadcast(s.room, message{Type: "peer-joined", PlayerID: s.player, Character: s.character})
	h.broadcast(s.room, message{Type: "action", PlayerID: s.player, Action: "avatar", Character: s.character})
	for {
		var m message
		if c.ReadJSON(&m) != nil {
			return
		}
		_ = alive("")
		if !s.limiter.allow(time.Now()) {
			_ = c.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.ClosePolicyViolation, "message rate exceeded"), time.Now().Add(time.Second))
			return
		}
		h.receive(r.Context(), s, m)
	}
}

// socketRefusal es un «no» definitivo: el cliente deja de reintentar.
type socketRefusal string

func (e socketRefusal) Error() string { return string(e) }

const (
	unauthorized socketRefusal = "unauthorized"
	roomDenied   socketRefusal = "room-denied"
)

// identify espera dos mensajes: quién es (sesión) y a qué sala entra (invitación).
func (h *hub) identify(ctx context.Context, c *websocket.Conn) (*seat, error) {
	_ = c.SetReadDeadline(time.Now().Add(8 * time.Second))
	var auth, join message
	if c.ReadJSON(&auth) != nil || auth.Type != "authenticate" || len(auth.Token) < 64 {
		return nil, unauthorized
	}
	var player string
	err := h.db.QueryRowContext(ctx, `SELECT user_id FROM user_sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now()`, hashToken(auth.Token)).Scan(&player)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, unauthorized
	}
	if err != nil {
		return nil, err
	}
	if c.ReadJSON(&join) != nil || join.Type != "join" || !validRoom.MatchString(strings.ToUpper(join.Room)) || len(join.Token) < 32 || (join.Character != "goth" && join.Character != "cyberpunk") {
		return nil, unauthorized
	}
	room := strings.ToUpper(join.Room)
	var allowed bool
	// La sesión se comprueba otra vez: pudo revocarse mientras llegaba el segundo mensaje.
	if err = h.db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM room_members m JOIN game_rooms g ON g.id=m.room_id JOIN user_sessions s ON s.user_id=m.user_id WHERE m.room_id=$1 AND m.user_id=$2 AND g.invite_hash=$3 AND g.status='open' AND s.token_hash=$4 AND s.revoked_at IS NULL AND s.expires_at>now())`, room, player, hashToken(join.Token), hashToken(auth.Token)).Scan(&allowed); err != nil {
		return nil, err
	}
	if !allowed {
		return nil, roomDenied
	}
	return &seat{conn: c, room: room, player: player, character: join.Character}, nil
}

// enter ocupa el lugar. Si la misma persona ya estaba con otro equipo, ese se cierra: nunca suma una tercera plaza.
func (h *hub) enter(s *seat) (*outbox, bool) {
	h.mu.Lock()
	peers := h.rooms[s.room]
	if peers == nil {
		peers = map[*websocket.Conn]string{}
		h.rooms[s.room] = peers
	}
	var replaced *websocket.Conn
	others := []message{}
	for existing, id := range peers {
		if id == s.player {
			replaced = existing
		} else {
			others = append(others, message{Type: "peer-joined", PlayerID: id, Character: h.avatars[id]})
		}
	}
	if len(peers) >= 2 && replaced == nil {
		h.mu.Unlock()
		return nil, false
	}
	if h.avatars == nil {
		h.avatars = map[string]string{}
	}
	h.avatars[s.player] = s.character
	if replaced != nil {
		delete(peers, replaced)
	}
	out := h.openOutbox(s.conn)
	peers[s.conn] = s.player
	// Con el candado puesto, «entraste» siempre llega antes que cualquier aviso de la pareja.
	for _, m := range append([]message{{Type: "joined", Room: s.room, PlayerID: s.player}}, others...) {
		_ = h.writeJSON(s.conn, m)
	}
	h.mu.Unlock()
	if replaced != nil {
		_ = replaced.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(4001, "session moved to another device"), time.Now().Add(time.Second))
		_ = replaced.Close()
	}
	return out, true
}

// leave libera el lugar, salvo que ya lo tenga otro equipo de la misma persona.
func (h *hub) leave(s *seat) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.rooms[s.room][s.conn] != s.player {
		return
	}
	delete(h.rooms[s.room], s.conn)
	delete(h.pendingHugs, s.room)
	h.broadcastLocked(s.room, message{Type: "peer-left", PlayerID: s.player})
	if len(h.rooms[s.room]) == 0 {
		delete(h.rooms, s.room)
	}
}

// receive atiende un mensaje ya dentro de la sala: lo contesta, lo ignora o lo reparte.
func (h *hub) receive(ctx context.Context, s *seat, m message) {
	switch m.Type {
	case "ping":
		_ = h.writeJSON(s.conn, message{Type: "pong", SentAt: m.SentAt})
		return
	case "move":
		// El hogar y el café miden 500 px de alto; la calle, 420.
		if m.X < 0 || m.X > 900 || m.Y < 0 || m.Y > 500 || !validPlace(m.Data) {
			return
		}
		m.Character = s.character
	case "action":
		if !wsActions[m.Action] {
			return
		}
		if !validActionData(m.Action, m.Data) || !h.applyAction(ctx, s, &m) {
			_ = h.writeJSON(s.conn, message{Type: "action-denied"})
			return
		}
	default:
		return
	}
	m.PlayerID, m.Room, m.Token = s.player, s.room, ""
	h.broadcast(s.room, m)
}

// applyAction resuelve lo que decide el servidor: el abrazo exige invitación y respuesta; el relé, dos aportes.
func (h *hub) applyAction(ctx context.Context, s *seat, m *message) bool {
	switch m.Action {
	case "hug-request":
		h.mu.Lock()
		defer h.mu.Unlock()
		if len(h.rooms[s.room]) < 2 {
			return false
		}
		if h.pendingHugs == nil {
			h.pendingHugs = map[string]string{}
		}
		h.pendingHugs[s.room] = s.player
		m.Action = "hug-invite"
	case "hug-accept", "hug-decline":
		h.mu.Lock()
		defer h.mu.Unlock()
		if requester, pending := h.pendingHugs[s.room]; !pending || requester == s.player {
			return false
		}
		delete(h.pendingHugs, s.room)
		if m.Action == "hug-accept" {
			m.Action = "hug"
		}
	case "activate-relay":
		awarded, err := h.contributeApartmentMission(ctx, s.room, s.player, "relay-first", relayReward)
		if err != nil {
			return false
		}
		if awarded {
			h.broadcast(s.room, message{Type: "cooperative-reward", Action: "relay-first", Coins: relayReward})
		}
	}
	return true
}

func (h *hub) broadcast(room string, m message) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.broadcastLocked(room, m)
}

// Si alguien no puede recibir, se cierra su conexión; su propio lector avisa a la pareja y libera el lugar.
func (h *hub) broadcastLocked(room string, m message) {
	raw, err := json.Marshal(m)
	if err != nil {
		return
	}
	for c := range h.rooms[room] {
		_ = h.send(c, raw)
	}
}

func (h *hub) revokePlayerSockets(player string) {
	h.mu.Lock()
	connections := make([]*websocket.Conn, 0, 2)
	for _, peers := range h.rooms {
		for connection, id := range peers {
			if id == player {
				connections = append(connections, connection)
			}
		}
	}
	h.mu.Unlock()
	for _, connection := range connections {
		_ = connection.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.ClosePolicyViolation, "session revoked"), time.Now().Add(time.Second))
		_ = connection.Close()
	}
}

// closeAllSockets avisa «reinicio» (1012): el cliente vuelve a conectarse solo.
func (h *hub) closeAllSockets() {
	h.outboxes.Range(func(c, _ any) bool {
		_ = c.(*websocket.Conn).WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.CloseServiceRestart, "restarting"), time.Now().Add(time.Second))
		_ = c.(*websocket.Conn).Close()
		return true
	})
}
