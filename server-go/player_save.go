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
	// Repaso por nivel («distrito-nivel»): vueltas, minuto en que toca y tropiezos. Las páginas anteriores no lo mandan.
	Review map[string][3]int `json:"review,omitempty"`
}

var saveName = regexp.MustCompile(`^[a-z0-9-]{1,32}$`)
var reviewName = regexp.MustCompile(`^[0-9]{1,2}-[1-6]$`)

func validReview(review map[string][3]int) bool {
	for id, m := range review {
		if !reviewName.MatchString(id) || m[0] < 0 || m[0] > 5 || m[1] < 0 || m[1] > 100_000_000 || m[2] < 0 || m[2] > 99 {
			return false
		}
	}
	return len(review) <= 132
}

// Solo se valida la forma: qué pasos existen lo sabe el cliente, que descarta lo que no reconoce.
func validGameSave(s gameSave) bool {
	if !saveName.MatchString(s.Story) || !saveName.MatchString(s.Place) || s.Done == nil || s.Quests == nil || len(s.Done) > 64 || len(s.Quests) > 32 || !validReview(s.Review) {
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
			databaseError(w, err)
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
	// «||» conserva el repaso si quien guarda es una página anterior, que no lo conoce.
	// Si otro equipo guardó después de «base», no se pisa: se devuelve lo actual para que el cliente lo combine.
	err = h.db.QueryRowContext(r.Context(), `INSERT INTO player_saves(player_id,save) VALUES($1,$2) ON CONFLICT(player_id) DO UPDATE SET save=player_saves.save||EXCLUDED.save,rev=player_saves.rev+1,updated_at=now() WHERE player_saves.rev=$3 RETURNING rev`, player, string(raw), in.Base).Scan(&rev)
	if errors.Is(err, sql.ErrNoRows) {
		current(http.StatusConflict)
		return
	}
	if err != nil {
		databaseError(w, err)
		return
	}
	jsonOut(w, http.StatusOK, map[string]int{"rev": rev})
}
