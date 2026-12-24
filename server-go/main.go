package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/gorilla/websocket"
	_ "github.com/jackc/pgx/v5/stdlib"
	"io"
	"io/fs"
	"log"
	"mime"
	"net"
	"net/http"
	"net/url"
	"os"
	"path"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

//go:embed migrations/*.sql
var migrationFiles embed.FS

//go:embed all:static
var webFiles embed.FS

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
	wsWriteMu   sync.Mutex
	rooms       map[string]map[*websocket.Conn]string
	avatars     map[string]string
	pendingHugs map[string]string
	db          *sql.DB
}

func (h *hub) writeJSON(c *websocket.Conn, value any) error {
	h.wsWriteMu.Lock()
	defer h.wsWriteMu.Unlock()
	_ = c.SetWriteDeadline(time.Now().Add(2 * time.Second))
	return c.WriteJSON(value)
}

var validRoom = regexp.MustCompile(`^[A-Z0-9]{4,8}$`)
var validUser = regexp.MustCompile(`^[A-Za-z0-9_-]{1,80}$`)
var robotProgramPattern = regexp.MustCompile(`^[FRL]{1,8}$`)
var fingerprintedAssetName = regexp.MustCompile(`-[A-Za-z0-9_-]{8,}\.[A-Za-z0-9]+$`)
var apartmentPrices = map[string]int{"sofa-neon": 15, "lamp-cyan": 5, "bot-rose": 10}
var storyCheckpoints = map[string]struct{}{"wake": {}, "nova": {}, "mystery": {}, "generator": {}, "puzzle": {}, "lesson": {}, "practice": {}, "reward": {}, "social": {}}

func validStoryCheckpoint(value string) bool {
	_, ok := storyCheckpoints[value]
	return ok
}

const alphaBranchMigrationHost = "ep-cool-block-bnfn062k.c-10.us-east-2.aws.neon.tech"

func originAllowed(origin, configured string) bool {
	if origin == "" {
		return false
	}
	if strings.TrimSpace(configured) == "" {
		if os.Getenv("APP_ENV") == "production" {
			return false
		}
		return origin == "http://localhost:5173" || origin == "http://127.0.0.1:5173"
	}
	for _, candidate := range strings.Split(configured, ",") {
		if origin == strings.TrimSpace(candidate) {
			return true
		}
	}
	return false
}

func staticCacheControl(name string) string {
	if name == "index.html" {
		return "no-cache, max-age=0, must-revalidate"
	}
	base := path.Base(name)
	if strings.HasPrefix(name, "assets/") && fingerprintedAssetName.MatchString(base) {
		return "public, max-age=31536000, immutable"
	}
	return "no-cache, max-age=0, must-revalidate"
}
func signupCodeConfigured() bool {
	return os.Getenv("APP_ENV") == "production" || os.Getenv("NULLCITY_ALPHA_INVITE_A") != "" || os.Getenv("NULLCITY_ALPHA_INVITE_B") != ""
}
func alphaInviteSlot(provided string) int {
	if len(provided) < 32 {
		return 0
	}
	for slot, key := range []string{"NULLCITY_ALPHA_INVITE_A", "NULLCITY_ALPHA_INVITE_B"} {
		want := os.Getenv(key)
		if len(want) >= 32 && len(provided) == len(want) && subtle.ConstantTimeCompare([]byte(provided), []byte(want)) == 1 {
			return slot + 1
		}
	}
	return 0
}
func alphaInvitesConfigured() bool {
	a, b := os.Getenv("NULLCITY_ALPHA_INVITE_A"), os.Getenv("NULLCITY_ALPHA_INVITE_B")
	return len(a) >= 32 && len(b) >= 32 && a != b
}
func requestOriginAllowed(r *http.Request, configured string) bool {
	origin := r.Header.Get("Origin")
	if originAllowed(origin, configured) {
		return true
	}
	proto := r.Header.Get("X-Forwarded-Proto")
	return (proto == "http" || proto == "https") && origin == proto+"://"+r.Host
}

var upgrader = websocket.Upgrader{CheckOrigin: func(r *http.Request) bool {
	return requestOriginAllowed(r, os.Getenv("NULLCITY_ALLOWED_ORIGINS"))
}}

func isDefaultApartmentItem(id string) bool {
	return id == "sofa-basic" || id == "lamp-warm" || id == "bot-cyan"
}

func validApartmentChoice(kind, id string) bool {
	switch kind {
	case "furniture":
		return id == "sofa-basic" || id == "sofa-neon"
	case "lighting":
		return id == "lamp-warm" || id == "lamp-cyan"
	case "pet":
		return id == "bot-cyan" || id == "bot-rose"
	default:
		return false
	}
}

func apartmentCatalog() []map[string]any {
	return []map[string]any{
		{"id": "sofa-neon", "name": "Sofá neon", "cost": apartmentPrices["sofa-neon"]},
		{"id": "lamp-cyan", "name": "Lámpara cian", "cost": apartmentPrices["lamp-cyan"]},
		{"id": "bot-rose", "name": "Mascota bot rosa", "cost": apartmentPrices["bot-rose"]},
	}
}

func randomToken(n int) (string, error) {
	b := make([]byte, n)
	if _, e := rand.Read(b); e != nil {
		return "", e
	}
	return hex.EncodeToString(b), nil
}
func hashToken(s string) string { h := sha256.Sum256([]byte(s)); return hex.EncodeToString(h[:]) }
func sessionUser(ctx context.Context, db *sql.DB, r *http.Request) (string, bool) {
	header := r.Header.Get("Authorization")
	if !strings.HasPrefix(header, "Bearer ") {
		return "", false
	}
	token := strings.TrimSpace(strings.TrimPrefix(header, "Bearer "))
	if len(token) < 64 || len(token) > 128 {
		return "", false
	}
	var id string
	err := db.QueryRowContext(ctx, `SELECT user_id FROM user_sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now()`, hashToken(token)).Scan(&id)
	return id, err == nil
}
func requireUser(w http.ResponseWriter, r *http.Request, db *sql.DB) (string, bool) {
	id, ok := sessionUser(r.Context(), db, r)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
	}
	return id, ok
}

func jsonOut(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func body(w http.ResponseWriter, r *http.Request, v any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 8192)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if decoder.Decode(v) != nil {
		http.Error(w, "invalid request", 400)
		return false
	}
	var extra any
	if err := decoder.Decode(&extra); err != io.EOF {
		http.Error(w, "invalid request", 400)
		return false
	}
	return true
}
func migrate(ctx context.Context, db *sql.DB) error {
	if _, e := db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS schema_migrations(version text PRIMARY KEY, checksum text, applied_at timestamptz NOT NULL DEFAULT now())`); e != nil {
		return e
	}
	if _, e := db.ExecContext(ctx, `ALTER TABLE schema_migrations ADD COLUMN IF NOT EXISTS checksum text`); e != nil {
		return e
	}
	entries, e := fs.ReadDir(migrationFiles, "migrations")
	if e != nil {
		return e
	}
	known := make(map[string]struct{}, len(entries))
	for _, entry := range entries {
		known[strings.TrimSuffix(entry.Name(), ".sql")] = struct{}{}
	}
	rows, e := db.QueryContext(ctx, `SELECT version FROM schema_migrations`)
	if e != nil {
		return e
	}
	for rows.Next() {
		var version string
		if e = rows.Scan(&version); e != nil {
			rows.Close()
			return e
		}
		if _, ok := known[version]; !ok {
			rows.Close()
			return fmt.Errorf("database contains unknown migration version %s; refusing to continue", version)
		}
	}
	if e = rows.Err(); e != nil {
		rows.Close()
		return e
	}
	rows.Close()
	for _, entry := range entries {
		version := strings.TrimSuffix(entry.Name(), ".sql")
		sqlBytes, e := migrationFiles.ReadFile("migrations/" + entry.Name())
		if e != nil {
			return e
		}
		checksum := migrationChecksum(sqlBytes)
		var recorded sql.NullString
		e = db.QueryRowContext(ctx, `SELECT checksum FROM schema_migrations WHERE version=$1`, version).Scan(&recorded)
		if e == nil {
			if recorded.Valid && recorded.String != checksum {
				return fmt.Errorf("migration checksum mismatch for %s; refusing to continue", version)
			}
			if !recorded.Valid {
				// Legacy rows have no recorded hash. This records the first verified baseline.
				if _, e = db.ExecContext(ctx, `UPDATE schema_migrations SET checksum=$2 WHERE version=$1 AND checksum IS NULL`, version, checksum); e != nil {
					return e
				}
			}
			continue
		}
		if e != sql.ErrNoRows {
			return e
		}
		tx, e := db.BeginTx(ctx, nil)
		if e != nil {
			return e
		}
		if _, e = tx.ExecContext(ctx, string(sqlBytes)); e == nil {
			_, e = tx.ExecContext(ctx, `INSERT INTO schema_migrations(version,checksum) VALUES($1,$2)`, version, checksum)
		}
		if e != nil {
			_ = tx.Rollback()
			return fmt.Errorf("migration %s: %w", version, e)
		}
		if e = tx.Commit(); e != nil {
			return e
		}
	}
	return nil
}

func migrationChecksum(raw []byte) string {
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:])
}
func (h *hub) ws(w http.ResponseWriter, r *http.Request) {
	c, e := upgrader.Upgrade(w, r, nil)
	if e != nil {
		return
	}
	defer c.Close()
	c.SetReadLimit(4096)
	_ = c.SetReadDeadline(time.Now().Add(8 * time.Second))
	var auth message
	if c.ReadJSON(&auth) != nil || auth.Type != "authenticate" || len(auth.Token) < 64 {
		_ = h.writeJSON(c, message{Type: "unauthorized"})
		return
	}
	var player string
	if h.db.QueryRowContext(r.Context(), `SELECT user_id FROM user_sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now()`, hashToken(auth.Token)).Scan(&player) != nil {
		_ = h.writeJSON(c, message{Type: "unauthorized"})
		return
	}
	var join message
	if c.ReadJSON(&join) != nil || join.Type != "join" || !validRoom.MatchString(strings.ToUpper(join.Room)) || len(join.Token) < 32 || (join.Character != "goth" && join.Character != "cyberpunk") {
		_ = h.writeJSON(c, message{Type: "unauthorized"})
		return
	}
	room := strings.ToUpper(join.Room)
	var allowed bool
	if h.db.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM room_members m JOIN game_rooms g ON g.id=m.room_id WHERE m.room_id=$1 AND m.user_id=$2 AND g.invite_hash=$3 AND g.status='open')`, room, player, hashToken(join.Token)).Scan(&allowed) != nil || !allowed {
		_ = h.writeJSON(c, message{Type: "room-denied"})
		return
	}
	h.mu.Lock()
	peers := h.rooms[room]
	if peers == nil {
		peers = map[*websocket.Conn]string{}
		h.rooms[room] = peers
	}
	var replaced *websocket.Conn
	for existing, existingPlayer := range peers {
		if existingPlayer == player {
			replaced = existing
			break
		}
	}
	if len(peers) >= 2 && replaced == nil {
		h.mu.Unlock()
		_ = h.writeJSON(c, message{Type: "room-full"})
		return
	}
	if h.avatars == nil {
		h.avatars = map[string]string{}
	}
	others := []message{}
	for _, id := range peers {
		if id != player {
			others = append(others, message{Type: "peer-joined", PlayerID: id, Character: h.avatars[id]})
		}
	}
	h.avatars[player] = join.Character
	if replaced != nil {
		delete(peers, replaced)
	}
	peers[c] = player
	h.mu.Unlock()
	if replaced != nil {
		_ = replaced.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(4001, "session moved to another device"), time.Now().Add(time.Second))
		_ = replaced.Close()
	}
	_ = c.SetReadDeadline(time.Time{})
	_ = h.writeJSON(c, message{Type: "joined", Room: room, PlayerID: player})
	for _, peer := range others {
		_ = h.writeJSON(c, peer)
	}
	h.broadcast(room, message{Type: "peer-joined", PlayerID: player, Character: join.Character})
	h.broadcast(room, message{Type: "action", PlayerID: player, Action: "avatar", Character: join.Character})
	defer func() {
		h.mu.Lock()
		// A replaced socket's deferred cleanup must not remove the new device's slot.
		if h.rooms[room][c] == player {
			delete(h.rooms[room], c)
			delete(h.pendingHugs, room)
			h.broadcastLocked(room, message{Type: "peer-left", PlayerID: player})
			if len(h.rooms[room]) == 0 {
				delete(h.rooms, room)
				delete(h.pendingHugs, room)
			}
		}
		h.mu.Unlock()
	}()
	var messageLimiter wsMessageLimiter
	for {
		var m message
		if c.ReadJSON(&m) != nil {
			return
		}
		if !messageLimiter.allow(time.Now()) {
			_ = c.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(websocket.ClosePolicyViolation, "message rate exceeded"), time.Now().Add(time.Second))
			return
		}
		if m.Type == "ping" {
			_ = h.writeJSON(c, message{Type: "pong", SentAt: m.SentAt})
			continue
		}
		// El hogar y el café miden 500 px de alto; la calle, 420.
		if m.Type == "move" && (m.X < 0 || m.X > 900 || m.Y < 0 || m.Y > 500 || !validPlace(m.Data)) {
			continue
		}
		if m.Type != "move" && m.Type != "action" {
			continue
		}
		if m.Type == "action" && m.Action != "activate-relay" && m.Action != "apartment-changed" && m.Action != "sit" && m.Action != "dance" && m.Action != "study-pair" && m.Action != "go-home" && m.Action != "go-cafe" && m.Action != "go-roof" && m.Action != "go-balcony" && m.Action != "hug-request" && m.Action != "hug-accept" && m.Action != "hug-decline" && m.Action != "talk-to-nova" && m.Action != "inspect-terminal" && m.Action != "generator-plan" && m.Action != "generator-review" && m.Action != "generator-run" && m.Action != "robot-plan" && m.Action != "robot-review" && m.Action != "robot-run" && m.Action != "robot-swap" && m.Action != "vault-plan" && m.Action != "vault-query" && m.Action != "vault-verdict" && m.Action != "vault-swap" && m.Action != "vault-team" {
			continue
		}
		if m.Type == "action" && (m.Action == "robot-plan" || m.Action == "robot-review") && !validRobotProgram(m.Data) {
			_ = h.writeJSON(c, message{Type: "action-denied"})
			continue
		}
		if m.Type == "action" && (m.Action == "generator-plan" || m.Action == "generator-review") && !validGeneratorConfig(m.Data) {
			_ = h.writeJSON(c, message{Type: "action-denied"})
			continue
		}
		if m.Type == "action" && strings.HasPrefix(m.Action, "vault-") && !validVaultData(m.Action, m.Data) {
			_ = h.writeJSON(c, message{Type: "action-denied"})
			continue
		}
		if m.Type == "action" && m.Action == "hug-request" {
			h.mu.Lock()
			if len(h.rooms[room]) < 2 {
				h.mu.Unlock()
				_ = h.writeJSON(c, message{Type: "action-denied"})
				continue
			}
			if h.pendingHugs == nil {
				h.pendingHugs = map[string]string{}
			}
			h.pendingHugs[room] = player
			h.mu.Unlock()
			m.Action = "hug-invite"
		}
		if m.Type == "action" && (m.Action == "hug-accept" || m.Action == "hug-decline") {
			h.mu.Lock()
			requester, pending := h.pendingHugs[room]
			valid := pending && requester != player
			if valid {
				delete(h.pendingHugs, room)
			}
			h.mu.Unlock()
			if !valid {
				_ = h.writeJSON(c, message{Type: "action-denied"})
				continue
			}
			if m.Action == "hug-accept" {
				m.Action = "hug"
			} else {
				m.Action = "hug-decline"
			}
		}
		if m.Type == "action" && m.Action == "activate-relay" {
			awarded, err := h.contributeApartmentMission(r.Context(), room, player, "relay-first", 20)
			if err != nil {
				_ = h.writeJSON(c, message{Type: "action-denied"})
				continue
			}
			if awarded {
				h.broadcast(room, message{Type: "cooperative-reward", Action: "relay-first", Coins: 20})
			}
		}
		m.PlayerID = player
		m.Room = room
		m.Token = ""
		if m.Type == "move" {
			m.Character = join.Character
		}
		h.broadcast(room, m)
	}
}

// Escena desde la que se mueve cada persona; vacío lo envían clientes anteriores.
func validPlace(place string) bool {
	switch place {
	case "", "home", "city", "cafe", "roof", "balcony":
		return true
	}
	return false
}

func validRobotProgram(program string) bool {
	return robotProgramPattern.MatchString(program)
}

// Data Vault cooperativo: solo se retransmite texto acotado entre los dos miembros; el servidor nunca
// ejecuta SQL ni concede progreso por estos mensajes.
func validVaultData(action, data string) bool {
	limits := map[string]int{"vault-plan": 240, "vault-query": 800, "vault-verdict": 24, "vault-swap": 0, "vault-team": 8}
	max, ok := limits[action]
	if !ok || len(data) > max || !utf8.ValidString(data) {
		return false
	}
	if action == "vault-team" && data != "ready" && data != "team" && data != "left" {
		return false
	}
	if action == "vault-verdict" && data != "ok" && data != "bad" && data != "timeout" {
		return false
	}
	for _, r := range data {
		if r < 0x20 && r != '\n' && r != '\t' {
			return false
		}
	}
	return true
}

func validGeneratorConfig(config string) bool {
	return len(config) == 3 && (config[0] == '0' || config[0] == '1') && (config[1] == '0' || config[1] == '1') && (config[2] == '0' || config[2] == '1')
}

// A one-time co-op reward is granted only after both authenticated room members contribute.
func (h *hub) contributeApartmentMission(ctx context.Context, room, player, mission string, reward int) (bool, error) {
	tx, err := h.db.BeginTx(ctx, nil)
	if err != nil {
		return false, err
	}
	defer tx.Rollback()
	var locked string
	if err := tx.QueryRowContext(ctx, `SELECT id FROM game_rooms WHERE id=$1 AND status='open' FOR UPDATE`, room).Scan(&locked); err != nil {
		return false, err
	}
	var member bool
	if err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM room_members WHERE room_id=$1 AND user_id=$2)`, room, player).Scan(&member); err != nil || !member {
		if err != nil {
			return false, err
		}
		return false, errors.New("player is not a room member")
	}
	if _, err := tx.ExecContext(ctx, `INSERT INTO apartment_mission_contributions(room_id,mission_id,player_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`, room, mission, player); err != nil {
		return false, err
	}
	var contributions int
	if err := tx.QueryRowContext(ctx, `SELECT count(*) FROM apartment_mission_contributions c JOIN room_members m ON m.room_id=c.room_id AND m.user_id=c.player_id WHERE c.room_id=$1 AND c.mission_id=$2`, room, mission).Scan(&contributions); err != nil {
		return false, err
	}
	if contributions < 2 {
		return false, tx.Commit()
	}
	rows, err := tx.QueryContext(ctx, `SELECT user_id FROM room_members WHERE room_id=$1 ORDER BY user_id`, room)
	if err != nil {
		return false, err
	}
	players := []string{}
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return false, err
		}
		players = append(players, id)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return false, err
	}
	rows.Close()
	if len(players) != 2 {
		return false, tx.Commit()
	}
	awarded := false
	for _, id := range players {
		result, err := tx.ExecContext(ctx, `INSERT INTO apartment_reward_claims(room_id,mission_id,player_id,coins) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`, room, mission, id, reward)
		if err != nil {
			return false, err
		}
		inserted, err := result.RowsAffected()
		if err != nil {
			return false, err
		}
		if inserted == 1 {
			if _, err := tx.ExecContext(ctx, `INSERT INTO player_wallets(player_id,coins) VALUES($1,$2) ON CONFLICT(player_id) DO UPDATE SET coins=player_wallets.coins+EXCLUDED.coins,updated_at=now()`, id, reward); err != nil {
				return false, err
			}
			awarded = true
		}
	}
	if err := tx.Commit(); err != nil {
		return false, err
	}
	return awarded, nil
}
func (h *hub) broadcast(room string, m message) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.broadcastLocked(room, m)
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
func (h *hub) broadcastLocked(room string, m message) {
	for c := range h.rooms[room] {
		if h.writeJSON(c, m) != nil {
			_ = c.Close()
			delete(h.rooms[room], c)
		}
	}
}

func setSecurityHeaders(w http.ResponseWriter) {
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
	w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss:; worker-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'")
	w.Header().Set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()")
	w.Header().Set("X-Frame-Options", "DENY")
}

type rateEntry struct {
	start time.Time
	count int
}
type requestLimiter struct {
	mu      sync.Mutex
	entries map[string]rateEntry
}

func (l *requestLimiter) allow(ip string) bool {
	return l.allowLimitAt(ip, time.Now(), 120)
}

func (l *requestLimiter) allowAt(key string, now time.Time) bool {
	return l.allowLimitAt(key, now, 120)
}

func (l *requestLimiter) allowLimitAt(key string, now time.Time, limit int) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.entries == nil {
		l.entries = make(map[string]rateEntry)
	}
	for candidate, entry := range l.entries {
		if now.Sub(entry.start) >= time.Minute {
			delete(l.entries, candidate)
		}
	}
	e, exists := l.entries[key]
	if !exists && len(l.entries) >= 4096 {
		return false
	}
	if !exists || now.Sub(e.start) >= time.Minute {
		e = rateEntry{start: now}
	}
	e.count++
	l.entries[key] = e
	return e.count <= limit
}

type wsMessageLimiter struct {
	start time.Time
	count int
}

func (l *wsMessageLimiter) allow(now time.Time) bool {
	if l.start.IsZero() || now.Sub(l.start) >= time.Second {
		l.start, l.count = now, 0
	}
	l.count++
	return l.count <= 60
}

func requestRateKey(r *http.Request, db *sql.DB) string {
	token := strings.TrimSpace(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "))
	if len(token) >= 64 {
		if player, ok := sessionUser(r.Context(), db, r); ok {
			return "player:" + player
		}
	}
	// Cloud Run proxy headers may contain caller-supplied X-Forwarded-For values.
	// Unauthenticated traffic shares one bounded bucket instead of trusting IP headers.
	return "anonymous"
}

type notebookPayload struct {
	Category   string   `json:"category"`
	Title      string   `json:"title"`
	Tags       []string `json:"tags"`
	Concept    string   `json:"concept"`
	District   *int     `json:"district"`
	Level      *int     `json:"level"`
	Language   string   `json:"language"`
	Body       string   `json:"body"`
	ReviewOn   string   `json:"reviewOn"`
	Visibility string   `json:"visibility"`
	Room       string   `json:"room"`
}

type notebookEntry struct {
	ID         int64     `json:"id"`
	OwnerID    string    `json:"ownerId"`
	Category   string    `json:"category"`
	Title      string    `json:"title"`
	Tags       []string  `json:"tags"`
	Concept    string    `json:"concept"`
	District   *int      `json:"district,omitempty"`
	Level      *int      `json:"level,omitempty"`
	Language   string    `json:"language"`
	Body       string    `json:"body"`
	ReviewOn   string    `json:"reviewOn,omitempty"`
	Visibility string    `json:"visibility"`
	Shared     bool      `json:"shared"`
	CreatedAt  time.Time `json:"createdAt"`
	UpdatedAt  time.Time `json:"updatedAt"`
}

type practiceEvent struct {
	District int    `json:"district"`
	Level    int    `json:"level"`
	Activity string `json:"activity"`
	Concept  string `json:"concept"`
	Hints    int    `json:"hintsUsed"`
}

type playerPreferences struct {
	GraphicsQuality string            `json:"graphicsQuality"`
	Renderer        string            `json:"renderer"`
	InternalRes     float64           `json:"internalResolution"`
	Diagnostics     bool              `json:"diagnostics"`
	UIScale         float64           `json:"uiScale"`
	FPSLimit        int               `json:"fpsLimit"`
	CameraZoom      float64           `json:"cameraZoom"`
	Lighting        bool              `json:"lighting"`
	Particles       bool              `json:"particles"`
	Rain            bool              `json:"rain"`
	Shadows         bool              `json:"shadows"`
	MasterVolume    int               `json:"masterVolume"`
	MusicVolume     int               `json:"musicVolume"`
	EffectsVolume   int               `json:"effectsVolume"`
	AmbientVolume   int               `json:"ambientVolume"`
	InterfaceVolume int               `json:"interfaceVolume"`
	Language        string            `json:"language"`
	EnglishBand     int               `json:"englishBand"`
	Translations    bool              `json:"translations"`
	ReducedMotion   bool              `json:"reducedMotion"`
	ReduceFlashes   bool              `json:"reduceFlashes"`
	HighContrast    bool              `json:"highContrast"`
	Sensitivity     float64           `json:"sensitivity"`
	Deadzone        float64           `json:"deadzone"`
	Keys            map[string]string `json:"keys"`
	GamepadButtons  map[string]int    `json:"gamepadButtons"`
}

func defaultPlayerPreferences() playerPreferences {
	return playerPreferences{
		GraphicsQuality: "high", Renderer: "auto", InternalRes: 1, UIScale: 1, FPSLimit: 0, CameraZoom: 1.04,
		Lighting: true, Particles: true, Rain: true, Shadows: true,
		MasterVolume: 70, MusicVolume: 45, EffectsVolume: 70, AmbientVolume: 45, InterfaceVolume: 60,
		Language: "es", EnglishBand: 1, Translations: true, Sensitivity: 1, Deadzone: .18,
		Keys:           map[string]string{"up": "W", "down": "S", "left": "A", "right": "D", "interact": "E", "journal": "B", "missions": "J", "inventory": "I", "map": "M", "pause": "ESC"},
		GamepadButtons: map[string]int{"interact": 0, "journal": 3, "inventory": 4, "map": 1, "pause": 9},
	}
}

func validPlayerPreferences(p playerPreferences) bool {
	if p.GraphicsQuality != "auto" && p.GraphicsQuality != "low" && p.GraphicsQuality != "medium" && p.GraphicsQuality != "high" {
		return false
	}
	if p.Renderer != "auto" && p.Renderer != "canvas" || p.InternalRes != .5 && p.InternalRes != .75 && p.InternalRes != 1 || p.UIScale < .8 || p.UIScale > 1.4 || p.FPSLimit != 0 && p.FPSLimit != 30 && p.FPSLimit != 60 && p.FPSLimit != 120 && p.FPSLimit != 144 && p.FPSLimit != 165 && p.FPSLimit != 240 || p.CameraZoom < .75 || p.CameraZoom > 1.6 {
		return false
	}
	for _, v := range []int{p.MasterVolume, p.MusicVolume, p.EffectsVolume, p.AmbientVolume, p.InterfaceVolume} {
		if v < 0 || v > 100 {
			return false
		}
	}
	if p.Language != "es" && p.Language != "en" || p.EnglishBand < 1 || p.EnglishBand > 6 || p.Sensitivity < .25 || p.Sensitivity > 2 || p.Deadzone < .05 || p.Deadzone > .4 {
		return false
	}
	if len(p.Keys) != 10 {
		return false
	}
	allowed := map[string]bool{"up": true, "down": true, "left": true, "right": true, "interact": true, "journal": true, "missions": true, "inventory": true, "map": true, "pause": true}
	used := map[string]bool{}
	keyPattern := regexp.MustCompile(`^[A-Z0-9]{1,16}$|^ESC$`)
	for name, value := range p.Keys {
		if !allowed[name] || !keyPattern.MatchString(value) {
			return false
		}
		if name != "pause" && used[value] {
			return false
		}
		used[value] = true
	}
	if len(p.GamepadButtons) != 5 {
		return false
	}
	allowedButtons := map[string]bool{"interact": true, "journal": true, "inventory": true, "map": true, "pause": true}
	usedButtons := map[int]bool{}
	for name, value := range p.GamepadButtons {
		if !allowedButtons[name] || value < 0 || value > 16 || usedButtons[value] {
			return false
		}
		usedButtons[value] = true
	}
	return true
}

func validNotebookPayload(p notebookPayload) bool {
	allowedCategory := map[string]bool{"note": true, "code": true, "error": true, "question": true, "glossary": true, "english": true, "review": true, "interview": true, "evidence": true}
	allowedLanguage := map[string]bool{"text": true, "java": true, "sql": true, "javascript": true, "typescript": true, "html": true, "css": true, "go": true, "english": true}
	if !allowedCategory[p.Category] || !allowedLanguage[p.Language] || p.Visibility != "private" && p.Visibility != "shared" {
		return false
	}
	if !utf8.ValidString(p.Title) || !utf8.ValidString(p.Body) || strings.ContainsRune(p.Title, '\x00') || strings.ContainsRune(p.Body, '\x00') || len([]byte(strings.TrimSpace(p.Title))) == 0 || len([]byte(p.Title)) > 120 || len([]byte(p.Body)) > 6000 || len(p.Tags) > 10 || len([]byte(p.Concept)) > 100 {
		return false
	}
	if p.District != nil && (*p.District < 1 || *p.District > 20) || p.Level != nil && (*p.Level < 1 || *p.Level > 6) {
		return false
	}
	for _, tag := range p.Tags {
		if !utf8.ValidString(tag) || len([]byte(tag)) == 0 || len([]byte(tag)) > 32 || strings.ContainsRune(tag, '\x00') {
			return false
		}
	}
	if p.ReviewOn != "" {
		if _, err := time.Parse("2006-01-02", p.ReviewOn); err != nil {
			return false
		}
	}
	if p.Visibility == "shared" && !validRoom.MatchString(strings.ToUpper(strings.TrimSpace(p.Room))) {
		return false
	}
	return true
}

func (h *hub) roomMember(ctx context.Context, room, player string) (bool, error) {
	var member bool
	err := h.db.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM room_members WHERE room_id=$1 AND user_id=$2)`, room, player).Scan(&member)
	return member, err
}

func (h *hub) notebook(w http.ResponseWriter, r *http.Request) {
	player, ok := requireUser(w, r, h.db)
	if !ok {
		return
	}
	switch r.Method {
	case http.MethodGet:
		room := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
		if room != "" {
			if !validRoom.MatchString(room) {
				http.Error(w, "invalid room", http.StatusBadRequest)
				return
			}
			member, err := h.roomMember(r.Context(), room, player)
			if err != nil {
				http.Error(w, "database error", 500)
				return
			}
			if !member {
				http.Error(w, "room access denied", 403)
				return
			}
		}
		rows, err := h.db.QueryContext(r.Context(), `SELECT id,owner_id,category,title,tags,concept,district,level,language,body,review_on,visibility,created_at,updated_at FROM notebook_entries WHERE (owner_id=$1 AND visibility='private') OR (visibility='shared' AND room_id=$2) ORDER BY updated_at DESC,id DESC LIMIT 100`, player, room)
		if err != nil {
			http.Error(w, "database error", 500)
			return
		}
		defer rows.Close()
		entries := []notebookEntry{}
		for rows.Next() {
			var entry notebookEntry
			var tags []byte
			var district, level sql.NullInt64
			var review sql.NullTime
			if err := rows.Scan(&entry.ID, &entry.OwnerID, &entry.Category, &entry.Title, &tags, &entry.Concept, &district, &level, &entry.Language, &entry.Body, &review, &entry.Visibility, &entry.CreatedAt, &entry.UpdatedAt); err != nil {
				http.Error(w, "database error", 500)
				return
			}
			_ = json.Unmarshal(tags, &entry.Tags)
			if district.Valid {
				value := int(district.Int64)
				entry.District = &value
			}
			if level.Valid {
				value := int(level.Int64)
				entry.Level = &value
			}
			if review.Valid {
				entry.ReviewOn = review.Time.Format("2006-01-02")
			}
			entry.Shared = entry.Visibility == "shared"
			entries = append(entries, entry)
		}
		jsonOut(w, 200, entries)
	case http.MethodPost:
		var payload notebookPayload
		if !body(w, r, &payload) {
			return
		}
		if !validNotebookPayload(payload) {
			http.Error(w, "invalid notebook entry", 400)
			return
		}
		room := strings.ToUpper(strings.TrimSpace(payload.Room))
		var roomValue any
		if payload.Visibility == "shared" {
			member, err := h.roomMember(r.Context(), room, player)
			if err != nil {
				http.Error(w, "database error", 500)
				return
			}
			if !member {
				http.Error(w, "room access denied", 403)
				return
			}
			roomValue = room
		}
		tags, _ := json.Marshal(payload.Tags)
		var review any
		if payload.ReviewOn != "" {
			review = payload.ReviewOn
		}
		tx, err := h.db.BeginTx(r.Context(), nil)
		if err != nil {
			http.Error(w, "database error", 500)
			return
		}
		defer tx.Rollback()
		if _, err = tx.ExecContext(r.Context(), `SELECT pg_advisory_xact_lock(hashtext($1))`, player); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		var count, used int
		if err = tx.QueryRowContext(r.Context(), `SELECT count(*),coalesce(sum(octet_length(title)+octet_length(body)),0) FROM notebook_entries WHERE owner_id=$1`, player).Scan(&count, &used); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		if count >= 100 || used+len(payload.Title)+len(payload.Body) > 524288 {
			http.Error(w, "notebook storage limit reached", http.StatusInsufficientStorage)
			return
		}
		var id int64
		if err = tx.QueryRowContext(r.Context(), `INSERT INTO notebook_entries(owner_id,room_id,visibility,category,title,tags,concept,district,level,language,body,review_on) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,$12) RETURNING id`, player, roomValue, payload.Visibility, payload.Category, strings.TrimSpace(payload.Title), string(tags), strings.TrimSpace(payload.Concept), payload.District, payload.Level, payload.Language, payload.Body, review).Scan(&id); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		if err = tx.Commit(); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		jsonOut(w, 201, map[string]any{"id": id})
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func (h *hub) notebookItem(w http.ResponseWriter, r *http.Request) {
	player, ok := requireUser(w, r, h.db)
	if !ok {
		return
	}
	id, err := strconv.ParseInt(strings.TrimPrefix(r.URL.Path, "/api/notebook/"), 10, 64)
	if err != nil || id <= 0 {
		http.Error(w, "invalid notebook id", 400)
		return
	}
	if r.Method == http.MethodDelete {
		result, err := h.db.ExecContext(r.Context(), `DELETE FROM notebook_entries WHERE id=$1 AND owner_id=$2`, id, player)
		if err != nil {
			http.Error(w, "database error", 500)
			return
		}
		count, _ := result.RowsAffected()
		if count == 0 {
			http.Error(w, "notebook entry not found", 404)
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.Method != http.MethodPut {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	var payload notebookPayload
	if !body(w, r, &payload) {
		return
	}
	if !validNotebookPayload(payload) {
		http.Error(w, "invalid notebook entry", 400)
		return
	}
	room := strings.ToUpper(strings.TrimSpace(payload.Room))
	var roomValue any
	if payload.Visibility == "shared" {
		member, err := h.roomMember(r.Context(), room, player)
		if err != nil {
			http.Error(w, "database error", 500)
			return
		}
		if !member {
			http.Error(w, "room access denied", 403)
			return
		}
		roomValue = room
	}
	tags, _ := json.Marshal(payload.Tags)
	var review any
	if payload.ReviewOn != "" {
		review = payload.ReviewOn
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if err != nil {
		http.Error(w, "database error", 500)
		return
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(r.Context(), `SELECT pg_advisory_xact_lock(hashtext($1))`, player); err != nil {
		http.Error(w, "database error", 500)
		return
	}
	var owned bool
	if err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM notebook_entries WHERE id=$1 AND owner_id=$2)`, id, player).Scan(&owned); err != nil {
		http.Error(w, "database error", 500)
		return
	}
	if !owned {
		http.Error(w, "notebook entry not found", 404)
		return
	}
	var used int
	if err = tx.QueryRowContext(r.Context(), `SELECT coalesce(sum(octet_length(title)+octet_length(body)),0) FROM notebook_entries WHERE owner_id=$1 AND id<>$2`, player, id).Scan(&used); err != nil {
		http.Error(w, "database error", 500)
		return
	}
	if used+len(payload.Title)+len(payload.Body) > 524288 {
		http.Error(w, "notebook storage limit reached", http.StatusInsufficientStorage)
		return
	}
	result, err := tx.ExecContext(r.Context(), `UPDATE notebook_entries SET room_id=$3,visibility=$4,category=$5,title=$6,tags=$7::jsonb,concept=$8,district=$9,level=$10,language=$11,body=$12,review_on=$13,updated_at=now() WHERE id=$1 AND owner_id=$2`, id, player, roomValue, payload.Visibility, payload.Category, strings.TrimSpace(payload.Title), string(tags), strings.TrimSpace(payload.Concept), payload.District, payload.Level, payload.Language, payload.Body, review)
	if err != nil {
		http.Error(w, "database error", 500)
		return
	}
	if count, _ := result.RowsAffected(); count == 0 {
		http.Error(w, "notebook entry not found", 404)
		return
	}
	if err = tx.Commit(); err != nil {
		http.Error(w, "database error", 500)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *hub) notebookPractice(w http.ResponseWriter, r *http.Request) {
	player, ok := requireUser(w, r, h.db)
	if !ok {
		return
	}
	if r.Method == http.MethodGet {
		rows, err := h.db.QueryContext(r.Context(), `SELECT district,level,activity,concept,hints_used,result,created_at FROM notebook_practice_events WHERE player_id=$1 ORDER BY created_at DESC LIMIT 100`, player)
		if err != nil {
			http.Error(w, "database error", 500)
			return
		}
		defer rows.Close()
		out := []map[string]any{}
		for rows.Next() {
			var district, level, hints int
			var activity, concept, result string
			var created time.Time
			if rows.Scan(&district, &level, &activity, &concept, &hints, &result, &created) == nil {
				out = append(out, map[string]any{"district": district, "level": level, "activity": activity, "concept": concept, "hintsUsed": hints, "result": result, "createdAt": created})
			}
		}
		jsonOut(w, 200, out)
		return
	}
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	var event practiceEvent
	if !body(w, r, &event) {
		return
	}
	activities := map[string]bool{"write": true, "rebuild": true, "debug": true, "predict": true, "transfer": true, "explain": true}
	if event.District < 1 || event.District > 20 || event.Level < 1 || event.Level > 6 || !activities[event.Activity] || event.Hints < 0 || event.Hints > 20 || len(event.Concept) > 100 || !utf8.ValidString(event.Concept) {
		http.Error(w, "invalid practice event", 400)
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if err != nil {
		http.Error(w, "database error", 500)
		return
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(r.Context(), `SELECT pg_advisory_xact_lock(hashtext($1))`, player); err != nil {
		http.Error(w, "database error", 500)
		return
	}
	var count int
	if err = tx.QueryRowContext(r.Context(), `SELECT count(*) FROM notebook_practice_events WHERE player_id=$1`, player).Scan(&count); err != nil {
		http.Error(w, "database error", 500)
		return
	}
	if count >= 10000 {
		http.Error(w, "practice history limit reached", http.StatusInsufficientStorage)
		return
	}
	if _, err = tx.ExecContext(r.Context(), `INSERT INTO notebook_practice_events(player_id,district,level,activity,concept,hints_used) VALUES($1,$2,$3,$4,$5,$6)`, player, event.District, event.Level, event.Activity, event.Concept, event.Hints); err != nil {
		http.Error(w, "database error", 500)
		return
	}
	if err = tx.Commit(); err != nil {
		http.Error(w, "database error", 500)
		return
	}
	jsonOut(w, 201, map[string]string{"result": "not-evaluated"})
}

func (h *hub) preferences(w http.ResponseWriter, r *http.Request) {
	player, ok := requireUser(w, r, h.db)
	if !ok {
		return
	}
	if r.Method == http.MethodGet {
		var raw []byte
		err := h.db.QueryRowContext(r.Context(), `SELECT preferences FROM player_preferences WHERE player_id=$1`, player).Scan(&raw)
		if errors.Is(err, sql.ErrNoRows) {
			jsonOut(w, 200, defaultPlayerPreferences())
			return
		}
		if err != nil {
			http.Error(w, "database error", 500)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write(raw)
		return
	}
	if r.Method != http.MethodPut {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	var p playerPreferences
	if !body(w, r, &p) {
		return
	}
	if !validPlayerPreferences(p) {
		http.Error(w, "invalid player preferences", 400)
		return
	}
	data, err := json.Marshal(p)
	if err != nil {
		http.Error(w, "invalid player preferences", 400)
		return
	}
	if _, err = h.db.ExecContext(r.Context(), `INSERT INTO player_preferences(player_id,preferences) VALUES($1,$2::jsonb) ON CONFLICT(player_id) DO UPDATE SET preferences=EXCLUDED.preferences,updated_at=now()`, player, string(data)); err != nil {
		http.Error(w, "database error", 500)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *hub) routes() http.Handler {
	mux := http.NewServeMux()
	limiter := &requestLimiter{entries: map[string]rateEntry{}}
	mux.HandleFunc("/health", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) })
	mux.HandleFunc("/health/db", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
		defer cancel()
		if h.db.PingContext(ctx) != nil {
			http.Error(w, "database unavailable", 503)
			return
		}
		jsonOut(w, 200, map[string]string{"database": "connected"})
	})
	mux.HandleFunc("/api/users", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.WriteHeader(405)
			return
		}
		var in struct {
			Name        string `json:"name"`
			SignupCode  string `json:"signupCode"`
			Room        string `json:"room"`
			InviteToken string `json:"inviteToken"`
		}
		if !body(w, r, &in) {
			return
		}
		in.Name = strings.TrimSpace(in.Name)
		if len(in.Name) < 1 || len(in.Name) > 40 {
			http.Error(w, "invalid profile", 400)
			return
		}
		slot := 0
		claimRoom := validRoom.MatchString(strings.ToUpper(in.Room)) && len(in.InviteToken) == 64
		if signupCodeConfigured() {
			slot = alphaInviteSlot(in.SignupCode)
			if slot == 0 && !claimRoom {
				http.Error(w, "valid unused alpha invitation or private room invitation required", http.StatusForbidden)
				return
			}
			if slot != 0 {
				var revoked bool
				if e := h.db.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM revoked_alpha_invites WHERE code_hash=$1)`, hashToken(in.SignupCode)).Scan(&revoked); e != nil {
					http.Error(w, "registration unavailable", http.StatusServiceUnavailable)
					return
				}
				if revoked {
					http.Error(w, "valid unused alpha invitation required", http.StatusForbidden)
					return
				}
			}
		}
		idEntropy, e := randomToken(16)
		if e != nil {
			http.Error(w, "internal error", 500)
			return
		}
		id := "u" + idEntropy
		token, e := randomToken(32)
		if e != nil {
			http.Error(w, "internal error", 500)
			return
		}
		recoveryCode, e := randomToken(32)
		if e != nil {
			http.Error(w, "internal error", 500)
			return
		}
		tx, e := h.db.BeginTx(r.Context(), nil)
		if e != nil {
			http.Error(w, "database unavailable", 503)
			return
		}
		defer tx.Rollback()
		var room string
		if claimRoom {
			room = strings.ToUpper(in.Room)
			var lockedRoom string
			if e = tx.QueryRowContext(r.Context(), `SELECT id FROM game_rooms WHERE id=$1 AND invite_hash=$2 AND status='open' FOR UPDATE`, room, hashToken(in.InviteToken)).Scan(&lockedRoom); e != nil {
				http.Error(w, "private room invitation required", http.StatusForbidden)
				return
			}
			var count int
			if e = tx.QueryRowContext(r.Context(), `SELECT count(*) FROM room_members WHERE room_id=$1`, room).Scan(&count); e != nil || count >= 2 {
				http.Error(w, "room unavailable", http.StatusForbidden)
				return
			}
			// Serialize claims across rooms so only the two alpha identity slots can be occupied.
			if signupCodeConfigured() {
				if _, e = tx.ExecContext(r.Context(), `SELECT pg_advisory_xact_lock(hashtext('nullcity-alpha-registration-slots'))`); e != nil {
					http.Error(w, "registration unavailable", http.StatusServiceUnavailable)
					return
				}
				var slotARevoked, slotBRevoked bool
				if e = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM revoked_alpha_invites WHERE code_hash=$1), EXISTS(SELECT 1 FROM revoked_alpha_invites WHERE code_hash=$2)`, hashToken(os.Getenv("NULLCITY_ALPHA_INVITE_A")), hashToken(os.Getenv("NULLCITY_ALPHA_INVITE_B"))).Scan(&slotARevoked, &slotBRevoked); e != nil {
					http.Error(w, "registration unavailable", http.StatusServiceUnavailable)
					return
				}
				if !slotARevoked {
					if e = tx.QueryRowContext(r.Context(), `SELECT CASE WHEN EXISTS(SELECT 1 FROM app_users WHERE alpha_slot=1) THEN 0 ELSE 1 END`).Scan(&slot); e != nil {
						http.Error(w, "registration unavailable", http.StatusServiceUnavailable)
						return
					}
				}
				if slot == 0 && !slotBRevoked {
					if e = tx.QueryRowContext(r.Context(), `SELECT CASE WHEN EXISTS(SELECT 1 FROM app_users WHERE alpha_slot=2) THEN 0 ELSE 2 END`).Scan(&slot); e != nil {
						http.Error(w, "registration unavailable", http.StatusServiceUnavailable)
						return
					}
				}
				if slot == 0 {
					http.Error(w, "alpha registration unavailable", http.StatusForbidden)
					return
				}
			}
		}
		if slot != 0 && !claimRoom {
			codeHash := hashToken(in.SignupCode)
			if _, e = tx.ExecContext(r.Context(), `SELECT pg_advisory_xact_lock(hashtext($1))`, codeHash); e != nil {
				http.Error(w, "registration unavailable", 503)
				return
			}
			var revoked bool
			if e = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM revoked_alpha_invites WHERE code_hash=$1)`, codeHash).Scan(&revoked); e != nil || revoked {
				http.Error(w, "valid unused alpha invitation required", http.StatusForbidden)
				return
			}
		}
		var slotArg any
		if slot != 0 {
			slotArg = slot
		}
		if _, e = tx.ExecContext(r.Context(), `INSERT INTO app_users(id,display_name,alpha_slot) VALUES($1,$2,$3)`, id, in.Name, slotArg); e != nil {
			if slot != 0 {
				http.Error(w, "alpha invitation already used", http.StatusForbidden)
			} else {
				http.Error(w, "profile unavailable", 409)
			}
			return
		}
		if claimRoom {
			if _, e = tx.ExecContext(r.Context(), `INSERT INTO room_members(room_id,user_id) VALUES($1,$2)`, room, id); e != nil {
				http.Error(w, "room unavailable", http.StatusForbidden)
				return
			}
		}
		if _, e = tx.ExecContext(r.Context(), `INSERT INTO user_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')`, hashToken(token), id); e != nil {
			http.Error(w, "session unavailable", 500)
			return
		}
		if _, e = tx.ExecContext(r.Context(), `INSERT INTO user_recovery_codes(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '1 year')`, id, hashToken(recoveryCode)); e != nil {
			http.Error(w, "recovery setup unavailable", 500)
			return
		}
		if tx.Commit() != nil {
			http.Error(w, "session unavailable", 500)
			return
		}
		out := map[string]string{"id": id, "name": in.Name, "sessionToken": token, "recoveryCode": recoveryCode}
		if claimRoom {
			out["room"] = room
			out["roleSlot"] = "guest"
		}
		jsonOut(w, 201, out)
	})
	mux.HandleFunc("/api/recovery", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		var in struct {
			RecoveryCode string `json:"recoveryCode"`
		}
		if !body(w, r, &in) || len(in.RecoveryCode) != 64 {
			http.Error(w, "recovery unavailable", http.StatusUnauthorized)
			return
		}
		newSession, err := randomToken(32)
		if err != nil {
			http.Error(w, "recovery unavailable", 500)
			return
		}
		newRecovery, err := randomToken(32)
		if err != nil {
			http.Error(w, "recovery unavailable", 500)
			return
		}
		tx, err := h.db.BeginTx(r.Context(), nil)
		if err != nil {
			http.Error(w, "recovery unavailable", 503)
			return
		}
		defer tx.Rollback()
		var id, displayName string
		err = tx.QueryRowContext(r.Context(), `SELECT c.user_id,u.display_name FROM user_recovery_codes c JOIN app_users u ON u.id=c.user_id WHERE c.token_hash=$1 AND c.revoked_at IS NULL AND c.expires_at>now() FOR UPDATE OF c`, hashToken(in.RecoveryCode)).Scan(&id, &displayName)
		if err != nil {
			http.Error(w, "recovery code invalid or already used", http.StatusUnauthorized)
			return
		}
		if _, err = tx.ExecContext(r.Context(), `UPDATE user_sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL`, id); err != nil {
			http.Error(w, "recovery unavailable", 503)
			return
		}
		if _, err = tx.ExecContext(r.Context(), `INSERT INTO user_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')`, hashToken(newSession), id); err != nil {
			http.Error(w, "recovery unavailable", 503)
			return
		}
		if _, err = tx.ExecContext(r.Context(), `UPDATE user_recovery_codes SET token_hash=$2,created_at=now(),expires_at=now()+interval '1 year' WHERE user_id=$1`, id, hashToken(newRecovery)); err != nil {
			http.Error(w, "recovery unavailable", 503)
			return
		}
		if err = tx.Commit(); err != nil {
			http.Error(w, "recovery unavailable", 503)
			return
		}
		h.revokePlayerSockets(id)
		jsonOut(w, http.StatusOK, map[string]string{"id": id, "name": displayName, "sessionToken": newSession, "recoveryCode": newRecovery})
	})
	mux.HandleFunc("/api/session", func(w http.ResponseWriter, r *http.Request) {
		id, ok := requireUser(w, r, h.db)
		if !ok {
			return
		}
		if r.Method == http.MethodDelete {
			_, e := h.db.ExecContext(r.Context(), `UPDATE user_sessions SET revoked_at=now() WHERE token_hash=$1`, hashToken(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")))
			if e != nil {
				http.Error(w, "session error", 500)
				return
			}
			h.revokePlayerSockets(id)
			w.WriteHeader(204)
			return
		}
		if r.Method != http.MethodGet {
			w.WriteHeader(405)
			return
		}
		var name string
		if h.db.QueryRowContext(r.Context(), `SELECT display_name FROM app_users WHERE id=$1`, id).Scan(&name) != nil {
			http.Error(w, "profile not found", 404)
			return
		}
		jsonOut(w, 200, map[string]string{"id": id, "name": name})
	})
	mux.HandleFunc("/api/profile", func(w http.ResponseWriter, r *http.Request) {
		id, ok := requireUser(w, r, h.db)
		if !ok {
			return
		}
		if r.Method == http.MethodGet {
			var name string
			if h.db.QueryRowContext(r.Context(), `SELECT display_name FROM app_users WHERE id=$1`, id).Scan(&name) != nil {
				http.Error(w, "profile not found", 404)
				return
			}
			jsonOut(w, 200, map[string]string{"id": id, "name": name})
			return
		}
		if r.Method != http.MethodPatch {
			w.WriteHeader(405)
			return
		}
		var in struct {
			Name string `json:"name"`
		}
		if !body(w, r, &in) {
			return
		}
		if len(strings.TrimSpace(in.Name)) < 1 || len(in.Name) > 40 {
			http.Error(w, "invalid profile", 400)
			return
		}
		_, e := h.db.ExecContext(r.Context(), `UPDATE app_users SET display_name=$1 WHERE id=$2`, strings.TrimSpace(in.Name), id)
		if e != nil {
			http.Error(w, "profile update failed", 500)
			return
		}
		jsonOut(w, 200, map[string]string{"id": id, "name": strings.TrimSpace(in.Name)})
	})
	mux.HandleFunc("/api/rooms", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.WriteHeader(405)
			return
		}
		player, authorized := requireUser(w, r, h.db)
		if !authorized {
			return
		}
		room, _ := randomToken(3)
		room = strings.ToUpper(room[:6])
		token, e := randomToken(32)
		if e != nil {
			http.Error(w, "internal error", 500)
			return
		}
		tx, e := h.db.BeginTx(r.Context(), nil)
		if e != nil {
			http.Error(w, "database error", 500)
			return
		}
		defer tx.Rollback()
		if _, e = tx.ExecContext(r.Context(), `INSERT INTO game_rooms(id,invite_hash,owner_id) VALUES($1,$2,$3)`, room, hashToken(token), player); e == nil {
			_, e = tx.ExecContext(r.Context(), `INSERT INTO room_members(room_id,user_id) VALUES($1,$2)`, room, player)
			if e == nil {
				_, e = tx.ExecContext(r.Context(), `INSERT INTO matches(id) VALUES($1)`, room)
			}
		}
		if e != nil {
			http.Error(w, "room creation failed", 409)
			return
		}
		if e = tx.Commit(); e != nil {
			http.Error(w, "database error", 500)
			return
		}
		jsonOut(w, 201, map[string]string{"room": room, "token": token})
	})
	mux.HandleFunc("/api/rooms/join", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.WriteHeader(405)
			return
		}
		player, authorized := requireUser(w, r, h.db)
		if !authorized {
			return
		}
		var in struct {
			Room  string `json:"room"`
			Token string `json:"token"`
		}
		if !body(w, r, &in) {
			return
		}
		in.Room = strings.ToUpper(in.Room)
		if !validRoom.MatchString(in.Room) || len(in.Token) < 32 {
			http.Error(w, "invalid invitation", 400)
			return
		}
		tx, e := h.db.BeginTx(r.Context(), nil)
		if e != nil {
			http.Error(w, "database error", 500)
			return
		}
		defer tx.Rollback()
		var lockedRoom string
		if e = tx.QueryRowContext(r.Context(), `SELECT id FROM game_rooms WHERE id=$1 AND invite_hash=$2 AND status='open' FOR UPDATE`, in.Room, hashToken(in.Token)).Scan(&lockedRoom); e != nil {
			http.Error(w, "invitation denied", 403)
			return
		}
		var count int
		if e = tx.QueryRowContext(r.Context(), `SELECT count(*) FROM room_members WHERE room_id=$1`, in.Room).Scan(&count); e != nil {
			http.Error(w, "room unavailable", 403)
			return
		}
		var alreadyMember bool
		if e = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM room_members WHERE room_id=$1 AND user_id=$2)`, in.Room, player).Scan(&alreadyMember); e != nil {
			http.Error(w, "room unavailable", 403)
			return
		}
		// Re-authentication from another device may restore an existing slot, but
		// must never add a third identity to a full room.
		if alreadyMember {
			var ownerID string
			if e = tx.QueryRowContext(r.Context(), `SELECT owner_id FROM game_rooms WHERE id=$1`, in.Room).Scan(&ownerID); e != nil {
				http.Error(w, "room unavailable", 403)
				return
			}
			if e = tx.Commit(); e != nil {
				http.Error(w, "database error", 500)
				return
			}
			role := "guest"
			if ownerID == player {
				role = "owner"
			}
			jsonOut(w, 200, map[string]string{"room": in.Room, "playerId": player, "roleSlot": role})
			return
		}
		if count >= 2 {
			http.Error(w, "room unavailable", 403)
			return
		}
		res, e := tx.ExecContext(r.Context(), `INSERT INTO room_members(room_id,user_id) SELECT id,$2 FROM game_rooms WHERE id=$1 AND invite_hash=$3 AND status='open' ON CONFLICT DO NOTHING`, in.Room, player, hashToken(in.Token))
		if e != nil {
			http.Error(w, "database error", 500)
			return
		}
		n, _ := res.RowsAffected()
		if n == 0 {
			http.Error(w, "invitation denied", 403)
			return
		}
		var ownerID string
		if e = tx.QueryRowContext(r.Context(), `SELECT owner_id FROM game_rooms WHERE id=$1`, in.Room).Scan(&ownerID); e != nil {
			http.Error(w, "room unavailable", 403)
			return
		}
		if e = tx.Commit(); e != nil {
			http.Error(w, "database error", 500)
			return
		}
		role := "guest"
		if ownerID == player {
			role = "owner"
		}
		jsonOut(w, 200, map[string]string{"room": in.Room, "playerId": player, "roleSlot": role})
	})
	mux.HandleFunc("/api/progress", func(w http.ResponseWriter, r *http.Request) {
		player, authorized := requireUser(w, r, h.db)
		if !authorized {
			return
		}
		if r.Method == http.MethodGet {
			rows, e := h.db.QueryContext(r.Context(), `SELECT district,level,completed FROM player_progress WHERE player_id=$1 ORDER BY district,level`, player)
			if e != nil {
				http.Error(w, "database error", 500)
				return
			}
			defer rows.Close()
			out := []map[string]any{}
			for rows.Next() {
				var d, l int
				var c bool
				if rows.Scan(&d, &l, &c) == nil {
					out = append(out, map[string]any{"district": d, "level": l, "completed": c})
				}
			}
			jsonOut(w, 200, out)
			return
		}
		w.WriteHeader(http.StatusMethodNotAllowed)
	})
	mux.HandleFunc("/api/story/checkpoint", func(w http.ResponseWriter, r *http.Request) {
		player, authorized := requireUser(w, r, h.db)
		if !authorized {
			return
		}
		if r.Method == http.MethodGet {
			checkpoint := "wake"
			err := h.db.QueryRowContext(r.Context(), `SELECT checkpoint FROM player_story_checkpoints WHERE player_id=$1`, player).Scan(&checkpoint)
			if err != nil && err != sql.ErrNoRows {
				http.Error(w, "database error", http.StatusInternalServerError)
				return
			}
			jsonOut(w, http.StatusOK, map[string]string{"checkpoint": checkpoint})
			return
		}
		if r.Method != http.MethodPut {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		var in struct {
			Checkpoint string `json:"checkpoint"`
		}
		if !body(w, r, &in) {
			return
		}
		if !validStoryCheckpoint(in.Checkpoint) {
			http.Error(w, "invalid checkpoint", http.StatusBadRequest)
			return
		}
		if _, err := h.db.ExecContext(r.Context(), `INSERT INTO player_story_checkpoints(player_id,checkpoint) VALUES($1,$2) ON CONFLICT(player_id) DO UPDATE SET checkpoint=EXCLUDED.checkpoint,updated_at=now()`, player, in.Checkpoint); err != nil {
			http.Error(w, "database error", http.StatusInternalServerError)
			return
		}
		jsonOut(w, http.StatusOK, map[string]string{"checkpoint": in.Checkpoint})
	})
	mux.HandleFunc("/api/apartment", func(w http.ResponseWriter, r *http.Request) {
		player, authorized := requireUser(w, r, h.db)
		if !authorized {
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodPut {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		room := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))
		if r.Method == http.MethodPut {
			var in struct {
				Room        string `json:"room"`
				FurnitureID string `json:"furnitureId"`
				LightingID  string `json:"lightingId"`
				PetStyle    string `json:"petStyle"`
			}
			if !body(w, r, &in) {
				return
			}
			room = strings.ToUpper(strings.TrimSpace(in.Room))
			if !validRoom.MatchString(room) || !validApartmentChoice("furniture", in.FurnitureID) || !validApartmentChoice("lighting", in.LightingID) || !validApartmentChoice("pet", in.PetStyle) {
				http.Error(w, "invalid apartment setting", 400)
				return
			}
			tx, err := h.db.BeginTx(r.Context(), nil)
			if err != nil {
				http.Error(w, "database error", 500)
				return
			}
			defer tx.Rollback()
			var member bool
			if err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM room_members WHERE room_id=$1 AND user_id=$2)`, room, player).Scan(&member); err != nil {
				http.Error(w, "database error", 500)
				return
			}
			if !member {
				http.Error(w, "room access denied", 403)
				return
			}
			for _, item := range []string{in.FurnitureID, in.LightingID, in.PetStyle} {
				if isDefaultApartmentItem(item) {
					continue
				}
				var unlocked bool
				if err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM room_apartment_unlocks WHERE room_id=$1 AND item_id=$2)`, room, item).Scan(&unlocked); err != nil {
					http.Error(w, "database error", 500)
					return
				}
				if !unlocked {
					http.Error(w, "apartment item is locked", 403)
					return
				}
			}
			_, err = tx.ExecContext(r.Context(), `INSERT INTO room_apartments(room_id) VALUES($1) ON CONFLICT DO NOTHING`, room)
			if err == nil {
				_, err = tx.ExecContext(r.Context(), `UPDATE room_apartments SET furniture_id=$2,lighting_id=$3,pet_style=$4,updated_by=$5,updated_at=now() WHERE room_id=$1`, room, in.FurnitureID, in.LightingID, in.PetStyle, player)
			}
			if err != nil {
				http.Error(w, "database error", 500)
				return
			}
			if err = tx.Commit(); err != nil {
				http.Error(w, "database error", 500)
				return
			}
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if !validRoom.MatchString(room) {
			http.Error(w, "invalid room", 400)
			return
		}
		var member bool
		if err := h.db.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM room_members WHERE room_id=$1 AND user_id=$2)`, room, player).Scan(&member); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		if !member {
			http.Error(w, "room access denied", 403)
			return
		}
		if _, err := h.db.ExecContext(r.Context(), `INSERT INTO room_apartments(room_id) VALUES($1) ON CONFLICT DO NOTHING`, room); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		if _, err := h.db.ExecContext(r.Context(), `INSERT INTO player_wallets(player_id) VALUES($1) ON CONFLICT DO NOTHING`, player); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		var furniture, lighting, pet string
		if err := h.db.QueryRowContext(r.Context(), `SELECT furniture_id,lighting_id,pet_style FROM room_apartments WHERE room_id=$1`, room).Scan(&furniture, &lighting, &pet); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		var coins int
		if err := h.db.QueryRowContext(r.Context(), `SELECT coins FROM player_wallets WHERE player_id=$1`, player).Scan(&coins); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		rows, err := h.db.QueryContext(r.Context(), `SELECT item_id FROM room_apartment_unlocks WHERE room_id=$1 ORDER BY item_id`, room)
		if err != nil {
			http.Error(w, "database error", 500)
			return
		}
		unlocks := []string{}
		for rows.Next() {
			var item string
			if rows.Scan(&item) == nil {
				unlocks = append(unlocks, item)
			}
		}
		rows.Close()
		jsonOut(w, 200, map[string]any{"room": room, "furnitureId": furniture, "lightingId": lighting, "petStyle": pet, "coins": coins, "unlocks": unlocks, "catalog": apartmentCatalog()})
	})
	mux.HandleFunc("/api/apartment/purchase", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		player, authorized := requireUser(w, r, h.db)
		if !authorized {
			return
		}
		var in struct {
			Room   string `json:"room"`
			ItemID string `json:"itemId"`
		}
		if !body(w, r, &in) {
			return
		}
		in.Room = strings.ToUpper(strings.TrimSpace(in.Room))
		cost, offered := apartmentPrices[in.ItemID]
		if !validRoom.MatchString(in.Room) || !offered {
			http.Error(w, "invalid apartment item", 400)
			return
		}
		tx, err := h.db.BeginTx(r.Context(), nil)
		if err != nil {
			http.Error(w, "database error", 500)
			return
		}
		defer tx.Rollback()
		var member bool
		if err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM room_members WHERE room_id=$1 AND user_id=$2)`, in.Room, player).Scan(&member); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		if !member {
			http.Error(w, "room access denied", 403)
			return
		}
		var already bool
		if err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM room_apartment_unlocks WHERE room_id=$1 AND item_id=$2)`, in.Room, in.ItemID).Scan(&already); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		if already {
			http.Error(w, "apartment item already unlocked", 409)
			return
		}
		if _, err = tx.ExecContext(r.Context(), `INSERT INTO player_wallets(player_id) VALUES($1) ON CONFLICT DO NOTHING`, player); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		var coins int
		if err = tx.QueryRowContext(r.Context(), `SELECT coins FROM player_wallets WHERE player_id=$1 FOR UPDATE`, player).Scan(&coins); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		if coins < cost {
			http.Error(w, "not enough coins", 409)
			return
		}
		if _, err = tx.ExecContext(r.Context(), `UPDATE player_wallets SET coins=coins-$2,updated_at=now() WHERE player_id=$1`, player, cost); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		if _, err = tx.ExecContext(r.Context(), `INSERT INTO room_apartment_unlocks(room_id,item_id,unlocked_by) VALUES($1,$2,$3)`, in.Room, in.ItemID, player); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		if err = tx.Commit(); err != nil {
			http.Error(w, "database error", 500)
			return
		}
		jsonOut(w, 200, map[string]any{"itemId": in.ItemID, "coins": coins - cost})
	})
	mux.HandleFunc("/api/inventory", func(w http.ResponseWriter, r *http.Request) {
		player, authorized := requireUser(w, r, h.db)
		if !authorized {
			return
		}
		if r.Method == http.MethodGet {
			rows, e := h.db.QueryContext(r.Context(), `SELECT item_id,quantity FROM inventory WHERE player_id=$1 ORDER BY item_id`, player)
			if e != nil {
				http.Error(w, "database error", 500)
				return
			}
			defer rows.Close()
			items := []map[string]any{}
			for rows.Next() {
				var id string
				var q int
				if rows.Scan(&id, &q) == nil {
					items = append(items, map[string]any{"itemId": id, "quantity": q})
				}
			}
			jsonOut(w, 200, items)
			return
		}
		w.WriteHeader(http.StatusMethodNotAllowed)
	})
	mux.HandleFunc("/api/notebook", h.notebook)
	mux.HandleFunc("/api/notebook/", h.notebookItem)
	mux.HandleFunc("/api/notebook/practice", h.notebookPractice)
	mux.HandleFunc("/api/workspace/tasks", h.workspaceTasks)
	mux.HandleFunc("/api/workspace/tasks/", h.workspaceTaskItem)
	mux.HandleFunc("/api/preferences", h.preferences)
	mux.HandleFunc("/ws", h.ws)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		if r.URL.Path == "/api" || strings.HasPrefix(r.URL.Path, "/api/") {
			http.NotFound(w, r)
			return
		}
		name := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
		if name == "." || name == "" {
			name = "index.html"
		}
		contents, err := webFiles.ReadFile("static/" + name)
		if err != nil {
			if path.Ext(name) != "" {
				http.NotFound(w, r)
				return
			}
			contents, err = webFiles.ReadFile("static/index.html")
			if err != nil {
				http.Error(w, "frontend assets are not embedded", http.StatusServiceUnavailable)
				return
			}
			name = "index.html"
		}
		if contentType := mime.TypeByExtension(path.Ext(name)); contentType != "" {
			w.Header().Set("Content-Type", contentType)
		}
		w.Header().Set("Cache-Control", staticCacheControl(name))
		setSecurityHeaders(w)
		if r.Method == http.MethodGet {
			_, _ = w.Write(contents)
		}
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// CORS va antes del limitador: sin estas cabeceras el navegador oculta el 429 como "Failed to fetch".
		origin := r.Header.Get("Origin")
		if requestOriginAllowed(r, os.Getenv("NULLCITY_ALLOWED_ORIGINS")) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
			w.Header().Set("Vary", "Origin")
		}
		if !limiter.allowLimitAt("global", time.Now(), 600) {
			http.Error(w, "rate limit exceeded", http.StatusTooManyRequests)
			return
		}
		if !limiter.allow(requestRateKey(r, h.db)) {
			http.Error(w, "rate limit exceeded", http.StatusTooManyRequests)
			return
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		mux.ServeHTTP(w, r)
	})
}
func main() {
	if len(os.Args) > 1 {
		switch os.Args[1] {
		case "migrate":
			runMigrateCommand()
			return
		case "migrate-cloud":
			runCloudMigrateCommand()
			return
		case "revoke-alpha-invite":
			runRevokeAlphaInviteCommand()
			return
		}
	}
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL is required")
	}
	if os.Getenv("APP_ENV") == "production" {
		if !alphaInvitesConfigured() {
			log.Fatal("production requires two distinct alpha invitation codes of at least 32 bytes")
		}
		if err := validateProductionDatabaseURL(dbURL); err != nil {
			log.Fatal("production database URL validation failed: ", err)
		}
	}
	db, e := sql.Open("pgx", dbURL)
	if e != nil {
		log.Fatal("database initialization failed")
	}
	defer db.Close()
	db.SetMaxOpenConns(5)
	db.SetMaxIdleConns(2)
	db.SetConnMaxIdleTime(5 * time.Minute)
	db.SetConnMaxLifetime(30 * time.Minute)
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if e = db.PingContext(ctx); e != nil {
		log.Fatal("database connection failed")
	}
	h := &hub{rooms: map[string]map[*websocket.Conn]string{}, pendingHugs: map[string]string{}, db: db}
	addr := os.Getenv("ADDR")
	if addr == "" {
		port := os.Getenv("PORT")
		if port == "" {
			port = "8080"
		}
		addr = ":" + port
	}
	log.Fatal(http.ListenAndServe(addr, h.routes()))
}

func validateMigrationTarget(raw string, acknowledged bool) error {
	if !acknowledged {
		return errors.New("explicit local migration acknowledgement required")
	}
	u, e := url.Parse(raw)
	if e != nil || u.Scheme != "postgres" && u.Scheme != "postgresql" {
		return errors.New("invalid PostgreSQL URL")
	}
	host := u.Hostname()
	if host != "localhost" && host != "127.0.0.1" && host != "::1" {
		return errors.New("only local disposable PostgreSQL is allowed")
	}
	if u.User == nil || !strings.Contains(strings.ToLower(u.Path), "test") {
		return errors.New("database name must include test")
	}
	return nil
}

func validateProductionDatabaseURL(raw string) error {
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "postgres" && u.Scheme != "postgresql") || u.Hostname() == "" || u.User == nil {
		return errors.New("invalid PostgreSQL connection URL")
	}
	if u.Query().Get("sslmode") != "verify-full" {
		return errors.New("TLS certificate and hostname verification are required")
	}
	if strings.EqualFold(u.Hostname(), "localhost") || net.ParseIP(u.Hostname()) != nil {
		return errors.New("production PostgreSQL must use a remote DNS hostname")
	}
	if !strings.HasSuffix(strings.ToLower(u.Hostname()), ".neon.tech") {
		return errors.New("production PostgreSQL must use a Neon DNS hostname")
	}
	return nil
}

func validateCloudMigrationTarget(raw string, acknowledged bool, expectedHost, expectedDatabase string) error {
	if !acknowledged {
		return errors.New("explicit cloud migration acknowledgement required")
	}
	if err := validateProductionDatabaseURL(raw); err != nil {
		return err
	}
	u, _ := url.Parse(raw)
	if !strings.EqualFold(expectedHost, alphaBranchMigrationHost) || !strings.EqualFold(u.Hostname(), alphaBranchMigrationHost) || strings.Contains(strings.ToLower(u.Hostname()), "-pooler") || expectedDatabase == "" || strings.TrimPrefix(u.Path, "/") != expectedDatabase {
		return errors.New("migration URL does not match the explicitly expected Neon host and database")
	}
	return nil
}

func runCloudMigrateCommand() {
	raw := os.Getenv("MIGRATION_DATABASE_URL")
	if err := validateCloudMigrationTarget(raw, os.Getenv("ALLOW_CLOUD_MIGRATIONS") == "YES", os.Getenv("MIGRATION_EXPECTED_HOST"), os.Getenv("MIGRATION_EXPECTED_DATABASE")); err != nil {
		log.Fatal("refusing cloud migration target: ", err)
	}
	u, _ := url.Parse(raw)
	database := strings.TrimPrefix(u.Path, "/")
	db, err := sql.Open("pgx", raw)
	if err != nil {
		log.Fatal("database initialization failed")
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if err = db.PingContext(ctx); err != nil {
		log.Fatal("Neon migration connection failed")
	}
	if err = migrate(ctx, db); err != nil {
		log.Fatal("Neon migration failed")
	}
	log.Printf("explicit Neon migration applied host=%s database=%s", u.Hostname(), database)
}

func runRevokeAlphaInviteCommand() {
	if os.Getenv("APP_ENV") != "production" || os.Getenv("ALLOW_ALPHA_INVITE_REVOCATION") != "YES" {
		log.Fatal("refusing invitation revocation without production mode and explicit acknowledgement")
	}
	raw := os.Getenv("DATABASE_URL")
	code := os.Getenv("NULLCITY_ALPHA_INVITE_TO_REVOKE")
	database := os.Getenv("MIGRATION_EXPECTED_DATABASE")
	if alphaInviteSlot(code) == 0 || database == "" {
		log.Fatal("refusing invitation revocation: code or expected database is not configured")
	}
	if err := validateCloudMigrationTarget(raw, true, os.Getenv("MIGRATION_EXPECTED_HOST"), database); err != nil {
		log.Fatal("refusing invitation revocation target: ", err)
	}
	db, err := sql.Open("pgx", raw)
	if err != nil {
		log.Fatal("database initialization failed")
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err = db.PingContext(ctx); err != nil {
		log.Fatal("Neon alpha connection failed")
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		log.Fatal("invitation revocation failed")
	}
	defer tx.Rollback()
	codeHash := hashToken(code)
	if _, err = tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, codeHash); err != nil {
		log.Fatal("invitation revocation failed")
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO revoked_alpha_invites(code_hash) VALUES($1) ON CONFLICT DO NOTHING`, codeHash); err != nil {
		log.Fatal("invitation revocation failed")
	}
	if err = tx.Commit(); err != nil {
		log.Fatal("invitation revocation failed")
	}
	u, _ := url.Parse(raw)
	log.Printf("alpha invitation revoked host=%s database=%s slot=%d", u.Hostname(), database, alphaInviteSlot(code))
}

func runMigrateCommand() {
	raw := os.Getenv("MIGRATION_DATABASE_URL")
	if e := validateMigrationTarget(raw, os.Getenv("ALLOW_LOCAL_MIGRATIONS") == "YES"); e != nil {
		log.Fatal("refusing migration target: ", e)
	}
	db, e := sql.Open("pgx", raw)
	if e != nil {
		log.Fatal("database open failed")
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if e = db.PingContext(ctx); e != nil {
		log.Fatal("local database ping failed")
	}
	if e = migrate(ctx, db); e != nil {
		log.Fatal("migration failed")
	}
	log.Print("local migrations applied")
}
