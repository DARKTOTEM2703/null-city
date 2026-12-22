package main

import (
	"database/sql"
	"net/http"
	"strconv"
	"strings"
	"time"
)

type workspaceTask struct {
	ID         int64     `json:"id"`
	OwnerID    string    `json:"ownerId"`
	Title      string    `json:"title"`
	Details    string    `json:"details"`
	Status     string    `json:"status"`
	Priority   string    `json:"priority"`
	DueOn      string    `json:"dueOn,omitempty"`
	Visibility string    `json:"visibility"`
	CanEdit    bool      `json:"canEdit"`
	CreatedAt  time.Time `json:"createdAt"`
	UpdatedAt  time.Time `json:"updatedAt"`
}

type workspaceTaskPayload struct {
	Title      string `json:"title"`
	Details    string `json:"details"`
	Status     string `json:"status"`
	Priority   string `json:"priority"`
	DueOn      string `json:"dueOn"`
	Visibility string `json:"visibility"`
	Room       string `json:"room"`
}

func validWorkspaceTask(p workspaceTaskPayload) bool {
	if len(strings.TrimSpace(p.Title)) < 1 || len(strings.TrimSpace(p.Title)) > 120 || len(p.Details) > 3000 {
		return false
	}
	if p.Status != "todo" && p.Status != "doing" && p.Status != "done" {
		return false
	}
	if p.Priority != "low" && p.Priority != "normal" && p.Priority != "high" {
		return false
	}
	if p.Visibility != "private" && p.Visibility != "shared" {
		return false
	}
	if p.DueOn != "" {
		if _, err := time.Parse("2006-01-02", p.DueOn); err != nil {
			return false
		}
	}
	return true
}

func nullableRoom(p workspaceTaskPayload) any {
	if p.Visibility == "shared" {
		return strings.ToUpper(strings.TrimSpace(p.Room))
	}
	return nil
}

func (h *hub) workspaceTasks(w http.ResponseWriter, r *http.Request) {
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
				http.Error(w, "database error", http.StatusInternalServerError)
				return
			}
			if !member {
				http.Error(w, "room access denied", http.StatusForbidden)
				return
			}
		}
		rows, err := h.db.QueryContext(r.Context(), `SELECT id,owner_id,title,details,status,priority,due_on,visibility,created_at,updated_at FROM workspace_tasks WHERE owner_id=$1 OR (visibility='shared' AND room_id=$2) ORDER BY CASE status WHEN 'todo' THEN 1 WHEN 'doing' THEN 2 ELSE 3 END,updated_at DESC LIMIT 200`, player, room)
		if err != nil {
			http.Error(w, "database error", http.StatusInternalServerError)
			return
		}
		defer rows.Close()
		out := []workspaceTask{}
		for rows.Next() {
			var task workspaceTask
			var due sql.NullTime
			if err := rows.Scan(&task.ID, &task.OwnerID, &task.Title, &task.Details, &task.Status, &task.Priority, &due, &task.Visibility, &task.CreatedAt, &task.UpdatedAt); err != nil {
				http.Error(w, "database error", http.StatusInternalServerError)
				return
			}
			if due.Valid {
				task.DueOn = due.Time.Format("2006-01-02")
			}
			task.CanEdit = task.OwnerID == player
			out = append(out, task)
		}
		jsonOut(w, http.StatusOK, out)
	case http.MethodPost:
		var payload workspaceTaskPayload
		if !body(w, r, &payload) {
			return
		}
		if !validWorkspaceTask(payload) {
			http.Error(w, "invalid workspace task", http.StatusBadRequest)
			return
		}
		room := strings.ToUpper(strings.TrimSpace(payload.Room))
		if payload.Visibility == "shared" {
			member, err := h.roomMember(r.Context(), room, player)
			if err != nil || !member {
				http.Error(w, "room access denied", http.StatusForbidden)
				return
			}
		}
		var due any
		if payload.DueOn != "" {
			due = payload.DueOn
		}
		tx, err := h.db.BeginTx(r.Context(), nil)
		if err != nil {
			http.Error(w, "database error", http.StatusServiceUnavailable)
			return
		}
		defer tx.Rollback()
		if _, err = tx.ExecContext(r.Context(), `SELECT pg_advisory_xact_lock(hashtext($1))`, "workspace:"+player); err != nil {
			http.Error(w, "database error", http.StatusInternalServerError)
			return
		}
		var count, used int
		if err = tx.QueryRowContext(r.Context(), `SELECT count(*),coalesce(sum(octet_length(title)+octet_length(details)),0) FROM workspace_tasks WHERE owner_id=$1`, player).Scan(&count, &used); err != nil {
			http.Error(w, "database error", http.StatusInternalServerError)
			return
		}
		if count >= 100 || used+len(payload.Title)+len(payload.Details) > 524288 {
			http.Error(w, "workspace storage limit reached", http.StatusInsufficientStorage)
			return
		}
		var id int64
		err = tx.QueryRowContext(r.Context(), `INSERT INTO workspace_tasks(owner_id,room_id,visibility,title,details,status,priority,due_on) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, player, nullableRoom(payload), payload.Visibility, strings.TrimSpace(payload.Title), payload.Details, payload.Status, payload.Priority, due).Scan(&id)
		if err != nil {
			http.Error(w, "database error", http.StatusInternalServerError)
			return
		}
		if err = tx.Commit(); err != nil {
			http.Error(w, "database error", http.StatusInternalServerError)
			return
		}
		jsonOut(w, http.StatusCreated, map[string]int64{"id": id})
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func (h *hub) workspaceTaskItem(w http.ResponseWriter, r *http.Request) {
	player, ok := requireUser(w, r, h.db)
	if !ok {
		return
	}
	id, err := strconv.ParseInt(strings.TrimPrefix(r.URL.Path, "/api/workspace/tasks/"), 10, 64)
	if err != nil || id <= 0 {
		http.Error(w, "invalid task id", http.StatusBadRequest)
		return
	}
	if r.Method == http.MethodDelete {
		result, err := h.db.ExecContext(r.Context(), `DELETE FROM workspace_tasks WHERE id=$1 AND owner_id=$2`, id, player)
		if err != nil {
			http.Error(w, "database error", http.StatusInternalServerError)
			return
		}
		count, _ := result.RowsAffected()
		if count == 0 {
			http.NotFound(w, r)
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.Method != http.MethodPut {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	var payload workspaceTaskPayload
	if !body(w, r, &payload) {
		return
	}
	if !validWorkspaceTask(payload) {
		http.Error(w, "invalid workspace task", http.StatusBadRequest)
		return
	}
	if payload.Visibility == "shared" {
		member, err := h.roomMember(r.Context(), strings.ToUpper(strings.TrimSpace(payload.Room)), player)
		if err != nil || !member {
			http.Error(w, "room access denied", http.StatusForbidden)
			return
		}
	}
	var due any
	if payload.DueOn != "" {
		due = payload.DueOn
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if err != nil {
		http.Error(w, "database error", http.StatusServiceUnavailable)
		return
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(r.Context(), `SELECT pg_advisory_xact_lock(hashtext($1))`, "workspace:"+player); err != nil {
		http.Error(w, "database error", http.StatusInternalServerError)
		return
	}
	var used int
	if err = tx.QueryRowContext(r.Context(), `SELECT coalesce(sum(octet_length(title)+octet_length(details)),0) FROM workspace_tasks WHERE owner_id=$1 AND id<>$2`, player, id).Scan(&used); err != nil {
		http.Error(w, "database error", http.StatusInternalServerError)
		return
	}
	if used+len(payload.Title)+len(payload.Details) > 524288 {
		http.Error(w, "workspace storage limit reached", http.StatusInsufficientStorage)
		return
	}
	result, err := tx.ExecContext(r.Context(), `UPDATE workspace_tasks SET room_id=$3,visibility=$4,title=$5,details=$6,status=$7,priority=$8,due_on=$9,updated_at=now() WHERE id=$1 AND owner_id=$2`, id, player, nullableRoom(payload), payload.Visibility, strings.TrimSpace(payload.Title), payload.Details, payload.Status, payload.Priority, due)
	if err != nil {
		http.Error(w, "database error", http.StatusInternalServerError)
		return
	}
	count, _ := result.RowsAffected()
	if count == 0 {
		http.NotFound(w, r)
		return
	}
	if err = tx.Commit(); err != nil {
		http.Error(w, "database error", http.StatusInternalServerError)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
