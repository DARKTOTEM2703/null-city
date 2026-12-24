package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

// Tablas de 008_player_journal.sql: bitácora, práctica y preferencias del jugador.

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
