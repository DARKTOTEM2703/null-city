package main

import (
	"context"
	"database/sql"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"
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
	// El título se cuenta en caracteres, como la base y el formulario; el detalle, en bytes, como la base.
	title := strings.TrimSpace(p.Title)
	if !storable(title) || !storable(p.Details) || title == "" || utf8.RuneCountInString(title) > 120 || len(p.Details) > 3000 {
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

const workspaceUsage = `SELECT count(*),coalesce(sum(octet_length(title)+octet_length(details)),0) FROM workspace_tasks WHERE owner_id=$1 AND id<>$2`

func (h *hub) workspaceTasks(w http.ResponseWriter, r *http.Request) {
	player, ok := requireUser(w, r, h.db)
	if !ok {
		return
	}
	switch r.Method {
	case http.MethodGet:
		tasks, err := h.listTasks(r, player)
		if err != nil {
			respondError(w, err)
			return
		}
		jsonOut(w, http.StatusOK, tasks)
	case http.MethodPost:
		if id, ok := h.saveTask(w, r, player, 0); ok {
			jsonOut(w, http.StatusCreated, map[string]int64{"id": id})
		}
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

func (h *hub) workspaceTaskItem(w http.ResponseWriter, r *http.Request) {
	player, ok := requireUser(w, r, h.db)
	if !ok {
		return
	}
	id, ok := pathID(w, r, "/api/workspace/tasks/")
	if !ok {
		return
	}
	switch r.Method {
	case http.MethodDelete:
		h.deleteOwned(w, r, `DELETE FROM workspace_tasks WHERE id=$1 AND owner_id=$2`, id, player)
	case http.MethodPut:
		if _, ok := h.saveTask(w, r, player, id); ok {
			w.WriteHeader(http.StatusNoContent)
		}
	default:
		w.WriteHeader(http.StatusMethodNotAllowed)
	}
}

// listTasks devuelve las propias y las que la pareja compartió.
func (h *hub) listTasks(r *http.Request, player string) ([]workspaceTask, error) {
	room, err := h.requestedRoom(r, player)
	if err != nil {
		return nil, err
	}
	rows, err := h.db.QueryContext(r.Context(), `SELECT id,owner_id,title,details,status,priority,due_on,visibility,created_at,updated_at FROM workspace_tasks WHERE owner_id=$1 OR (visibility='shared' AND room_id=$2) ORDER BY CASE status WHEN 'todo' THEN 1 WHEN 'doing' THEN 2 ELSE 3 END,updated_at DESC LIMIT 200`, player, room)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []workspaceTask{}
	for rows.Next() {
		var task workspaceTask
		var due sql.NullTime
		if err := rows.Scan(&task.ID, &task.OwnerID, &task.Title, &task.Details, &task.Status, &task.Priority, &due, &task.Visibility, &task.CreatedAt, &task.UpdatedAt); err != nil {
			return nil, err
		}
		if due.Valid {
			task.DueOn = due.Time.Format("2006-01-02")
		}
		task.CanEdit = task.OwnerID == player
		out = append(out, task)
	}
	return out, rows.Err()
}

// saveTask crea (id 0) o cambia una tarea propia.
func (h *hub) saveTask(w http.ResponseWriter, r *http.Request, player string, id int64) (int64, bool) {
	var p workspaceTaskPayload
	if !body(w, r, &p) {
		return 0, false
	}
	if !validWorkspaceTask(p) {
		http.Error(w, "invalid workspace task", http.StatusBadRequest)
		return 0, false
	}
	room, err := h.sharedWith(r.Context(), p.Visibility, p.Room, player)
	if err != nil {
		respondError(w, err)
		return 0, false
	}
	ok := h.inTx(w, r, func(ctx context.Context, tx *sql.Tx) error {
		if err := lockKey(ctx, tx, "workspace:"+player); err != nil {
			return err
		}
		if err := roomToStore(ctx, tx, workspaceUsage, player, id, len(p.Title)+len(p.Details), "workspace storage limit reached"); err != nil {
			return err
		}
		fields := []any{player, room, p.Visibility, strings.TrimSpace(p.Title), p.Details, p.Status, p.Priority, optional(p.DueOn)}
		if id == 0 {
			return tx.QueryRowContext(ctx, `INSERT INTO workspace_tasks(owner_id,room_id,visibility,title,details,status,priority,due_on) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, fields...).Scan(&id)
		}
		result, err := tx.ExecContext(ctx, `UPDATE workspace_tasks SET room_id=$2,visibility=$3,title=$4,details=$5,status=$6,priority=$7,due_on=$8,updated_at=now() WHERE owner_id=$1 AND id=$9`, append(fields, id)...)
		return mustAffect(result, err, refuse(http.StatusNotFound, "not found"))
	})
	return id, ok
}
