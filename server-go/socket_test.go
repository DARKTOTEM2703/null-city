package main

import (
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

func TestStrangersCannotExhaustAPlayersQuota(t *testing.T) {
	h, l, now := &hub{}, &requestLimiter{}, time.Now()
	token := strings.Repeat("a", 64)
	h.sessions.put(hashToken(token), "player")
	stranger := httptest.NewRequest(http.MethodGet, "/api/session", nil)
	unknown := httptest.NewRequest(http.MethodGet, "/api/session", nil)
	unknown.Header.Set("Authorization", "Bearer "+strings.Repeat("b", 64))
	mine := httptest.NewRequest(http.MethodGet, "/api/session", nil)
	mine.Header.Set("Authorization", "Bearer "+token)
	for i := 0; i < 2000; i++ {
		h.requestAllowed(l, stranger, now)
	}
	if h.requestAllowed(l, stranger, now) || h.requestAllowed(l, unknown, now) {
		t.Fatal("anonymous traffic must stay bounded, before touching the database")
	}
	if !h.requestAllowed(l, mine, now) {
		t.Fatal("a stranger locked a signed-in player out")
	}
}
