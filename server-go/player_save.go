package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
)

// Tabla de 011_player_saves.sql: avance de historia y misiones. Es narrativo; nunca acredita dominio.

type questSave struct {
	Opened []int `json:"opened"`
	Step   int   `json:"step"`
}
type gameSave struct {
	Story  string               `json:"story"`
	Place  string               `json:"place"`
	Done   []string             `json:"done"`
	Quests map[string]questSave `json:"quests"`
}

var saveName = regexp.MustCompile(`^[a-z0-9-]{1,32}$`)

// Solo se valida la forma: qué pasos existen lo sabe el cliente, que descarta lo que no reconoce.
func validGameSave(s gameSave) bool {
	if !saveName.MatchString(s.Story) || !saveName.MatchString(s.Place) || s.Done == nil || s.Quests == nil || len(s.Done) > 64 || len(s.Quests) > 32 {
		return false
	}
	for _, id := range s.Done {
		if !saveName.MatchString(id) {
			return false
		}
	}
	for id, q := range s.Quests {
		if !saveName.MatchString(id) || q.Opened == nil || len(q.Opened) > 32 || q.Step < 0 || q.Step > 99 {
			return false
		}
		for _, n := range q.Opened {
			if n < 0 || n > 999 {
				return false
			}
		}
	}
	return true
}

func (h *hub) playerSave(w http.ResponseWriter, r *http.Request) {
	player, authorized := requireUser(w, r, h.db)
	if !authorized {
		return
	}
	current := func(status int) {
		rev, save := 0, json.RawMessage("null")
		if err := h.db.QueryRowContext(r.Context(), `SELECT rev,save FROM player_saves WHERE player_id=$1`, player).Scan(&rev, &save); err != nil && !errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "database error", http.StatusInternalServerError)
			return
		}
		jsonOut(w, status, map[string]any{"rev": rev, "save": save})
	}
	if r.Method == http.MethodGet {
		current(http.StatusOK)
		return
	}
	if r.Method != http.MethodPut {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	var in struct {
		Base int      `json:"base"`
		Save gameSave `json:"save"`
	}
	if !body(w, r, &in) {
		return
	}
	if in.Base < 0 || !validGameSave(in.Save) {
		http.Error(w, "invalid save", http.StatusBadRequest)
		return
	}
	raw, err := json.Marshal(in.Save)
	if err != nil {
		http.Error(w, "invalid save", http.StatusBadRequest)
		return
	}
	var rev int
	// Si otro equipo guardó después de «base», no se pisa: se devuelve lo actual para que el cliente lo combine.
	err = h.db.QueryRowContext(r.Context(), `INSERT INTO player_saves(player_id,save) VALUES($1,$2) ON CONFLICT(player_id) DO UPDATE SET save=EXCLUDED.save,rev=player_saves.rev+1,updated_at=now() WHERE player_saves.rev=$3 RETURNING rev`, player, string(raw), in.Base).Scan(&rev)
	if errors.Is(err, sql.ErrNoRows) {
		current(http.StatusConflict)
		return
	}
	if err != nil {
		http.Error(w, "database error", http.StatusInternalServerError)
		return
	}
	jsonOut(w, http.StatusOK, map[string]int{"rev": rev})
}
