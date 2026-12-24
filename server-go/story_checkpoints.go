package main

import (
	"database/sql"
	"net/http"
)

// Tabla de 010_story_checkpoints.sql: punto narrativo de cada jugador.

var storyCheckpoints = map[string]struct{}{"wake": {}, "nova": {}, "mystery": {}, "generator": {}, "puzzle": {}, "lesson": {}, "practice": {}, "reward": {}, "social": {}}

func validStoryCheckpoint(value string) bool {
	_, ok := storyCheckpoints[value]
	return ok
}

func (h *hub) storyCheckpoint(w http.ResponseWriter, r *http.Request) {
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
}
