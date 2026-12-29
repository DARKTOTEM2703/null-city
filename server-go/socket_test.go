package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

// pair abre una conexión real y devuelve los dos extremos.
func pair(t *testing.T) (server, client *websocket.Conn) {
	t.Helper()
	got := make(chan *websocket.Conn, 1)
	up := websocket.Upgrader{}
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c, err := up.Upgrade(w, r, nil)
		if err == nil {
			got <- c
		}
	}))
	t.Cleanup(s.Close)
	client, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(s.URL, "http"), nil)
	if err != nil {
		t.Fatal(err)
	}
	server = <-got
	t.Cleanup(func() { client.Close(); server.Close() })
	return server, client
}

func TestSlowPeerDoesNotDelayAnyone(t *testing.T) {
	slow, _ := pair(t) // nadie lee del otro lado
	fast, reader := pair(t)
	h := &hub{rooms: map[string]map[*websocket.Conn]string{"SLOW": {slow: "a"}, "FAST": {fast: "b"}}}
	for _, c := range []*websocket.Conn{slow, fast} {
		o := h.openOutbox(c)
		defer h.closeOutbox(c, o)
	}
	big := strings.Repeat("x", 60000)
	start := time.Now()
	for i := 0; i < wsQueueLimit*3; i++ {
		h.broadcast("SLOW", message{Type: "action", Data: big})
	}
	h.broadcast("FAST", message{Type: "pong"})
	if took := time.Since(start); took > 2*time.Second {
		t.Fatalf("broadcasting waited for the network: %s", took)
	}
	var m message
	_ = reader.SetReadDeadline(time.Now().Add(2 * time.Second))
	if err := reader.ReadJSON(&m); err != nil || m.Type != "pong" {
		t.Fatalf("fast room did not receive its message: %v %+v", err, m)
	}
	if h.send(slow, []byte("{}")) == nil {
		time.Sleep(100 * time.Millisecond)
		if slow.WriteControl(websocket.PingMessage, nil, time.Now().Add(time.Second)) == nil {
			t.Fatal("a peer that cannot keep up must be disconnected")
		}
	}
}

func TestOutboxKeepsOrder(t *testing.T) {
	c, reader := pair(t)
	h := &hub{}
	o := h.openOutbox(c)
	defer h.closeOutbox(c, o)
	for i := 0; i < 100; i++ {
		_ = h.writeJSON(c, message{Type: fmt.Sprint(i)})
	}
	for i := 0; i < 100; i++ {
		var m message
		if err := reader.ReadJSON(&m); err != nil || m.Type != fmt.Sprint(i) {
			t.Fatalf("message %d arrived as %q (%v)", i, m.Type, err)
		}
	}
}

func request(path, token string) *http.Request {
	r := httptest.NewRequest(http.MethodGet, path, nil)
	if token != "" {
		r.Header.Set("Authorization", "Bearer "+token)
	}
	return r
}

func TestStrangersCannotExhaustAPlayersQuota(t *testing.T) {
	h, l, now := &hub{}, &requestLimiter{}, time.Now()
	mine, stolen := strings.Repeat("a", 64), strings.Repeat("c", 64)
	h.sessions.put(hashToken(mine), "player")
	for i := 0; i < 2000; i++ {
		h.requestAllowed(l, request("/api/session", ""), now)
	}
	if h.requestAllowed(l, request("/api/session", ""), now) {
		t.Fatal("anonymous traffic must stay bounded")
	}
	if !h.requestAllowed(l, request("/api/session", mine), now) || !h.requestAllowed(l, request("/ws", ""), now) {
		t.Fatal("a stranger locked a signed-in player out")
	}
	// Recién arrancado el servidor nadie está en memoria: el tráfico anónimo no debe cerrarle el paso a una sesión.
	if !l.allowAt(unknownSessionKey, now) {
		t.Fatal("anonymous traffic consumed the quota for sessions not seen yet")
	}
	for i := 0; i < 200; i++ {
		l.allowAt(unknownSessionKey, now)
	}
	// h.db es nil: si esto tocara la base, fallaría.
	if h.requestAllowed(l, request("/api/session", strings.Repeat("b", 64)), now) {
		t.Fatal("made-up tokens must be bounded before touching the database")
	}
	h.sessions.put(hashToken(stolen), "player")
	h.sessions.forget("player")
	if _, known := h.sessions.get(hashToken(stolen)); known {
		t.Fatal("a revoked token kept spending its owner's quota")
	}
}

func TestDatabaseFailureDoesNotExpelFromTheSocket(t *testing.T) {
	db, err := sql.Open("pgx", "postgres://nobody:x@127.0.0.1:1/none?connect_timeout=1")
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	server, client := pair(t)
	_ = client.WriteJSON(message{Type: "authenticate", Token: strings.Repeat("a", 64)})
	_, err = (&hub{db: db}).identify(context.Background(), server)
	var no socketRefusal
	if err == nil || errors.As(err, &no) {
		t.Fatalf("a database outage must not look like a refusal: %v", err)
	}
}

func TestJoinedArrivesBeforeAnyPeerNotice(t *testing.T) {
	h := &hub{rooms: map[string]map[*websocket.Conn]string{}}
	a, readerA := pair(t)
	b, readerB := pair(t)
	for _, s := range []*seat{{conn: a, room: "ROOM", player: "a", character: "goth"}, {conn: b, room: "ROOM", player: "b", character: "cyberpunk"}} {
		o, ok := h.enter(s)
		if !ok {
			t.Fatal("two people must fit")
		}
		defer h.closeOutbox(s.conn, o)
	}
	h.broadcast("ROOM", message{Type: "peer-joined", PlayerID: "b"})
	for name, want := range map[string][]string{"a": {"joined", "peer-joined"}, "b": {"joined", "peer-joined"}} {
		reader := map[string]*websocket.Conn{"a": readerA, "b": readerB}[name]
		for _, kind := range want {
			var m message
			_ = reader.SetReadDeadline(time.Now().Add(2 * time.Second))
			if err := reader.ReadJSON(&m); err != nil || m.Type != kind {
				t.Fatalf("%s expected %s, got %q (%v)", name, kind, m.Type, err)
			}
		}
	}
	c, _ := pair(t)
	if _, ok := h.enter(&seat{conn: c, room: "ROOM", player: "c"}); ok {
		t.Fatal("a third person must not enter")
	}
}
