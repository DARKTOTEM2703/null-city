package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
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
	if !utf8.ValidString(p.Title) || !utf8.ValidString(p.Body) || strings.ContainsRune(p.Title, '\x00') || strings.ContainsRune(p.Body, '\x00') || len([]byte(strings.TrimSpace(p.Title))) == 0 || utf8.RuneCountInString(p.Title) > 120 || len([]byte(p.Body)) > 6000 || len(p.Tags) > 10 || utf8.RuneCountInString(p.Concept) > 100 {
		return false
	}
	if p.District != nil && (*p.District < 1 || *p.District > 20) || p.Level != nil && (*p.Level < 1 || *p.Level > 6) {
		return false
	}
	for _, tag := range p.Tags {
		if !utf8.ValidString(tag) || len([]byte(tag)) == 0 || utf8.RuneCountInString(tag) > 32 || strings.ContainsRune(tag, '\x00') {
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

const notebookUsage = `SELECT count(*),coalesce(sum(octet_length(title)+octet_length(body)),0) FROM notebook_entries WHERE owner_id=$1 AND id<>$2`

func (h *hub) notebook(w http.ResponseWriter, r *http.Request) {
	player, ok := requireUser(w, r, h.db)
	if !ok {
		return
	}
	switch r.Method {
	case http.MethodGet:
		entries, err := h.listNotes(r, player)
		if err != nil {
			respondError(w, err)
			return
		}
		jsonOut(w, http.StatusOK, entries)
	case http.MethodPost:
		if id, ok := h.saveNote(w, r, player, 0); ok {
			jsonOut(w, http.StatusCreated, map[string]int64{"id": id})
		}
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func (h *hub) notebookItem(w http.ResponseWriter, r *http.Request) {
	player, ok := requireUser(w, r, h.db)
	if !ok {
		return
	}
	id, ok := pathID(w, r, "/api/notebook/")
	if !ok {
		return
	}
	switch r.Method {
	case http.MethodDelete:
		h.deleteOwned(w, r, `DELETE FROM notebook_entries WHERE id=$1 AND owner_id=$2`, id, player)
	case http.MethodPut:
		if _, ok := h.saveNote(w, r, player, id); ok {
			w.WriteHeader(http.StatusNoContent)
		}
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

// listNotes devuelve las propias y las compartidas en la sala pedida.
func (h *hub) listNotes(r *http.Request, player string) ([]notebookEntry, error) {
	room, err := h.requestedRoom(r, player)
	if err != nil {
		return nil, err
	}
	rows, err := h.db.QueryContext(r.Context(), `SELECT id,owner_id,category,title,tags,concept,district,level,language,body,review_on,visibility,created_at,updated_at FROM notebook_entries WHERE (owner_id=$1 AND visibility='private') OR (visibility='shared' AND room_id=$2) ORDER BY updated_at DESC,id DESC LIMIT 100`, player, room)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	entries := []notebookEntry{}
	for rows.Next() {
		var entry notebookEntry
		var tags []byte
		var review sql.NullTime
		if err := rows.Scan(&entry.ID, &entry.OwnerID, &entry.Category, &entry.Title, &tags, &entry.Concept, &entry.District, &entry.Level, &entry.Language, &entry.Body, &review, &entry.Visibility, &entry.CreatedAt, &entry.UpdatedAt); err != nil {
			return nil, err
		}
		if err := json.Unmarshal(tags, &entry.Tags); err != nil {
			return nil, err
		}
		if review.Valid {
			entry.ReviewOn = review.Time.Format("2006-01-02")
		}
		entry.Shared = entry.Visibility == "shared"
		entries = append(entries, entry)
	}
	return entries, rows.Err()
}

// saveNote crea (id 0) o cambia una nota propia.
func (h *hub) saveNote(w http.ResponseWriter, r *http.Request, player string, id int64) (int64, bool) {
	var p notebookPayload
	if !body(w, r, &p) {
		return 0, false
	}
	if !validNotebookPayload(p) {
		http.Error(w, "invalid notebook entry", http.StatusBadRequest)
		return 0, false
	}
	room, err := h.sharedWith(r.Context(), p.Visibility, p.Room, player)
	if err != nil {
		respondError(w, err)
		return 0, false
	}
	tags, _ := json.Marshal(p.Tags)
	ok := h.inTx(w, r, func(ctx context.Context, tx *sql.Tx) error {
		if err := lockKey(ctx, tx, player); err != nil {
			return err
		}
		if err := roomToStore(ctx, tx, notebookUsage, player, id, len(p.Title)+len(p.Body), "notebook storage limit reached"); err != nil {
			return err
		}
		fields := []any{player, room, p.Visibility, p.Category, strings.TrimSpace(p.Title), string(tags), strings.TrimSpace(p.Concept), p.District, p.Level, p.Language, p.Body, optional(p.ReviewOn)}
		if id == 0 {
			return tx.QueryRowContext(ctx, `INSERT INTO notebook_entries(owner_id,room_id,visibility,category,title,tags,concept,district,level,language,body,review_on) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,$12) RETURNING id`, fields...).Scan(&id)
		}
		result, err := tx.ExecContext(ctx, `UPDATE notebook_entries SET room_id=$2,visibility=$3,category=$4,title=$5,tags=$6::jsonb,concept=$7,district=$8,level=$9,language=$10,body=$11,review_on=$12,updated_at=now() WHERE owner_id=$1 AND id=$13`, append(fields, id)...)
		return mustAffect(result, err, refuse(http.StatusNotFound, "not found"))
	})
	return id, ok
}

func (h *hub) notebookPractice(w http.ResponseWriter, r *http.Request) {
	player, ok := requireUser(w, r, h.db)
	if !ok {
		return
	}
	if r.Method == http.MethodGet {
		rows, err := h.db.QueryContext(r.Context(), `SELECT district,level,activity,concept,hints_used,result,created_at FROM notebook_practice_events WHERE player_id=$1 ORDER BY created_at DESC LIMIT 100`, player)
		if err != nil {
			databaseError(w, err)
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
	if h.inTx(w, r, func(ctx context.Context, tx *sql.Tx) error {
		if err := lockKey(ctx, tx, player); err != nil {
			return err
		}
		var count int
		if err := tx.QueryRowContext(ctx, `SELECT count(*) FROM notebook_practice_events WHERE player_id=$1`, player).Scan(&count); err != nil {
			return err
		}
		if count >= 10000 {
			return refuse(http.StatusInsufficientStorage, "practice history limit reached")
		}
		_, err := tx.ExecContext(ctx, `INSERT INTO notebook_practice_events(player_id,district,level,activity,concept,hints_used) VALUES($1,$2,$3,$4,$5,$6)`, player, event.District, event.Level, event.Activity, event.Concept, event.Hints)
		return err
	}) {
		jsonOut(w, http.StatusCreated, map[string]string{"result": "not-evaluated"})
	}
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
			databaseError(w, err)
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
		databaseError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
