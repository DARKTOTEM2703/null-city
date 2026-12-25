package main

import (
	"database/sql"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	_ "github.com/jackc/pgx/v5/stdlib"
)

// Una base que no contesta no debe confundirse con una sesión vencida: el cliente la borraría.
func TestDatabaseFailureIsNotUnauthorized(t *testing.T) {
	db, err := sql.Open("pgx", "postgres://u@127.0.0.1:1/x?sslmode=disable&connect_timeout=1")
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	for token, want := range map[string]int{"": http.StatusUnauthorized, strings.Repeat("a", 64): http.StatusServiceUnavailable} {
		r, w := httptest.NewRequest(http.MethodGet, "/api/session", nil), httptest.NewRecorder()
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		if _, ok := requireUser(w, r, db); ok || w.Code != want {
			t.Fatalf("token de %d: %d, se esperaba %d", len(token), w.Code, want)
		}
	}
}
