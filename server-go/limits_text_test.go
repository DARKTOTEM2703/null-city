package main

import (
	"context"
	"database/sql"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
)

// El formulario cuenta letras: un título con acentos que cabe en pantalla también cabe en el servidor.
func TestTitlesAreCountedInCharacters(t *testing.T) {
	accented := strings.Repeat("ñ", 120)
	task := workspaceTaskPayload{Title: accented, Status: "todo", Priority: "normal", Visibility: "private"}
	note := notebookPayload{Title: accented, Category: "note", Language: "text", Visibility: "private", Concept: strings.Repeat("é", 100), Tags: []string{strings.Repeat("á", 32)}}
	if !validWorkspaceTask(task) || !validNotebookPayload(note) {
		t.Fatal("se rechazó un texto que cabe en el formulario")
	}
	task.Title, note.Title = accented+"ñ", accented+"ñ"
	if validWorkspaceTask(task) || validNotebookPayload(note) {
		t.Fatal("se aceptó un título de 121 letras")
	}
	task.Title = "a\x00b"
	if validWorkspaceTask(task) {
		t.Fatal("el byte cero llegaría a la base y daría un 500")
	}
}

// Las dos personas pulsan «desbloquear» a la vez: una compra y la otra recibe 409, nunca 500.
func TestSimultaneousPurchaseIsNotAServerError(t *testing.T) {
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
	room, _ := randomToken(3)
	room = strings.ToUpper(room)
	players, sessions := [2]string{}, [2]string{}
	for i := range players {
		players[i], _ = randomToken(16)
		sessions[i], _ = randomToken(32)
		for _, q := range []struct {
			query string
			args  []any
		}{
			{`INSERT INTO app_users(id,display_name) VALUES($1,'buyer')`, []any{players[i]}},
			{`INSERT INTO user_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '1 hour')`, []any{hashToken(sessions[i]), players[i]}},
			{`INSERT INTO player_wallets(player_id,coins) VALUES($1,20)`, []any{players[i]}},
		} {
			if _, err = db.Exec(q.query, q.args...); err != nil {
				t.Fatal(err)
			}
		}
	}
	if _, err = db.Exec(`INSERT INTO game_rooms(id,invite_hash,owner_id) VALUES($1,'x',$2)`, room, players[0]); err != nil {
		t.Fatal(err)
	}
	for _, id := range players {
		if _, err = db.Exec(`INSERT INTO room_members(room_id,user_id) VALUES($1,$2)`, room, id); err != nil {
			t.Fatal(err)
		}
	}
	defer func() {
		_, _ = db.Exec(`DELETE FROM game_rooms WHERE id=$1`, room)
		for _, id := range players {
			_, _ = db.Exec(`DELETE FROM app_users WHERE id=$1`, id)
		}
	}()
	h := &hub{db: db}
	for _, item := range []string{"sofa-neon", "lamp-cyan", "bot-rose"} {
		var statuses [2]int
		var wg sync.WaitGroup
		start := make(chan struct{})
		for i := range players {
			wg.Add(1)
			go func() {
				defer wg.Done()
				w, r := httptest.NewRecorder(), httptest.NewRequest(http.MethodPost, "/api/apartment/purchase", strings.NewReader(`{"room":"`+room+`","itemId":"`+item+`"}`))
				r.Header.Set("Authorization", "Bearer "+sessions[i])
				<-start
				h.apartmentPurchase(w, r)
				statuses[i] = w.Code
			}()
		}
		close(start)
		wg.Wait()
		if statuses[0]+statuses[1] != http.StatusOK+http.StatusConflict {
			t.Fatalf("%s: %v", item, statuses)
		}
	}
}
