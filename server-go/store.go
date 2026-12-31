package main

// Piezas que comparten todos los manejadores: transacciones, rechazos y permisos. Cada manejador pone solo su regla.

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strconv"
	"strings"
)

// refusal es un «no» con su código HTTP; cualquier otro error es una falla de la base.
type refusal struct {
	status  int
	message string
}

func (e refusal) Error() string { return e.message }

func refuse(status int, message string) error { return refusal{status, message} }

func respondError(w http.ResponseWriter, err error) {
	var no refusal
	if errors.As(err, &no) {
		http.Error(w, no.message, no.status)
		return
	}
	databaseError(w, err)
}

// inTx corre el trabajo completo o no deja nada. Si algo falla, contesta por su cuenta y devuelve false.
func (h *hub) inTx(w http.ResponseWriter, r *http.Request, work func(ctx context.Context, tx *sql.Tx) error) bool {
	tx, err := h.db.BeginTx(r.Context(), nil)
	if err == nil {
		defer tx.Rollback()
		if err = work(r.Context(), tx); err == nil {
			err = tx.Commit()
		}
	}
	if err != nil {
		respondError(w, err)
	}
	return err == nil
}

// lockKey pone en fila las operaciones con la misma clave hasta que termine la transacción.
func lockKey(ctx context.Context, tx *sql.Tx, key string) error {
	_, err := tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, key)
	return err
}

// mustAffect convierte «no cambió ninguna fila» en un rechazo.
func mustAffect(result sql.Result, err error, otherwise error) error {
	if err != nil {
		return err
	}
	if count, err := result.RowsAffected(); err != nil {
		return err
	} else if count == 0 {
		return otherwise
	}
	return nil
}

// optional guarda un texto vacío como NULL.
func optional(value string) any {
	if value == "" {
		return nil
	}
	return value
}

// storable dice si PostgreSQL acepta el texto: el byte cero lo rechaza y acabaría en un 500.
func storable(value string) bool { return !strings.ContainsRune(value, '\x00') }

func roomCode(value string) string { return strings.ToUpper(strings.TrimSpace(value)) }

// querier es la base o una transacción abierta.
type querier interface {
	QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row
}

func isMember(ctx context.Context, q querier, room, player string) (member bool, err error) {
	err = q.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM room_members WHERE room_id=$1 AND user_id=$2)`, room, player).Scan(&member)
	return member, err
}

func memberOnly(ctx context.Context, q querier, room, player string) error {
	member, err := isMember(ctx, q, room, player)
	if err == nil && !member {
		return refuse(http.StatusForbidden, "room access denied")
	}
	return err
}

// requestedRoom lee «?room=»: vacío significa solo lo propio; con valor, hay que ser de esa sala.
func (h *hub) requestedRoom(r *http.Request, player string) (string, error) {
	room := roomCode(r.URL.Query().Get("room"))
	if room == "" {
		return "", nil
	}
	if !validRoom.MatchString(room) {
		return "", refuse(http.StatusBadRequest, "invalid room")
	}
	return room, memberOnly(r.Context(), h.db, room, player)
}

// sharedWith dice con qué sala se comparte algo: NULL si es privado.
func (h *hub) sharedWith(ctx context.Context, visibility, room, player string) (any, error) {
	if visibility != "shared" {
		return nil, nil
	}
	room = roomCode(room)
	return room, memberOnly(ctx, h.db, room, player)
}

func pathID(w http.ResponseWriter, r *http.Request, prefix string) (int64, bool) {
	id, err := strconv.ParseInt(strings.TrimPrefix(r.URL.Path, prefix), 10, 64)
	if err != nil || id <= 0 {
		http.Error(w, "invalid id", http.StatusBadRequest)
		return 0, false
	}
	return id, true
}

// deleteOwned borra una fila solo si es de quien la pide. «query» recibe id y dueño.
func (h *hub) deleteOwned(w http.ResponseWriter, r *http.Request, query string, id int64, player string) {
	result, err := h.db.ExecContext(r.Context(), query, id, player)
	if err = mustAffect(result, err, refuse(http.StatusNotFound, "not found")); err != nil {
		respondError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// Cada persona guarda hasta 100 notas y 100 tareas, y 512 KiB de cada cosa.
const (
	maxOwnedItems = 100
	maxOwnedBytes = 512 << 10
)

// roomToStore revisa el cupo de quien guarda. «usage» devuelve cuántas filas y bytes tiene, sin contar la que se edita ($2).
func roomToStore(ctx context.Context, tx *sql.Tx, usage, player string, editing int64, size int, full string) error {
	var count, used int
	if err := tx.QueryRowContext(ctx, usage, player, editing).Scan(&count, &used); err != nil {
		return err
	}
	if count >= maxOwnedItems || used+size > maxOwnedBytes {
		return refuse(http.StatusInsufficientStorage, full)
	}
	return nil
}
