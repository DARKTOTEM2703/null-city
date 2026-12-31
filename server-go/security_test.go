package main

import (
	"context"
	"database/sql"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestCloudRunRateLimitSeparatesSourcesAndRoutes(t *testing.T) {
	t.Setenv("K_SERVICE", "test")
	h, l, now := &hub{}, &requestLimiter{}, time.Now()
	from := func(path, forwarded string) bool {
		r := request(path, "")
		r.Header.Set("X-Forwarded-For", forwarded)
		return h.requestAllowed(l, r, now)
	}
	for i := 0; i < 1000; i++ {
		from("/api/users", "198.51.100.1")
	}
	// La entrada anterior a la última la escribe quien llama: no cambia su cupo.
	if from("/api/users", "203.0.113.200, 198.51.100.1") {
		t.Fatal("one source exceeded its quota")
	}
	if !from("/api/users", "203.0.113.9") || !from("/api/recovery", "198.51.100.1") {
		t.Fatal("one source locked out other sources or routes")
	}
	for i := 0; i < 5000; i++ {
		from("/ws", "10.0."+string(rune('0'+i%10))+"."+string(rune('0'+i/10%10)))
	}
	if from("/ws", "203.0.113.77") || len(l.entries) > 1000 {
		t.Fatal("the shared ceiling must bound requests and entries", len(l.entries))
	}
}

func TestRoomInvitationSignupExpires(t *testing.T) {
	raw := os.Getenv("TEST_DATABASE_URL")
	if raw == "" {
		t.Skip("set TEST_DATABASE_URL to a disposable local PostgreSQL database")
	}
	if err := validateMigrationTarget(raw, true); err != nil {
		t.Fatal(err)
	}
	db, err := sql.Open("pgx", raw)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	if err = migrate(context.Background(), db); err != nil {
		t.Fatal(err)
	}
	t.Setenv("NULLCITY_ALPHA_INVITE_A", strings.Repeat("a", 40))
	owner, _ := randomToken(16)
	invite, _ := randomToken(32)
	room, _ := randomToken(3)
	room = strings.ToUpper(room)
	if _, err = db.Exec(`INSERT INTO app_users(id,display_name) VALUES($1,'owner')`, owner); err != nil {
		t.Fatal(err)
	}
	if _, err = db.Exec(`INSERT INTO game_rooms(id,invite_hash,owner_id,created_at) VALUES($1,$2,$3,now()-interval '8 days')`, room, hashToken(invite), owner); err != nil {
		t.Fatal(err)
	}
	defer func() {
		_, _ = db.Exec(`DELETE FROM game_rooms WHERE id=$1`, room)
		_, _ = db.Exec(`DELETE FROM app_users WHERE id=$1`, owner)
	}()
	h := &hub{db: db}
	w := httptest.NewRecorder()
	h.users(w, httptest.NewRequest(http.MethodPost, "/api/users", strings.NewReader(`{"name":"late","room":"`+room+`","inviteToken":"`+invite+`"}`)))
	if w.Code != http.StatusForbidden || !strings.Contains(w.Body.String(), "expired") {
		t.Fatalf("expired room invitation created an account: %d %s", w.Code, w.Body.String())
	}
}
