package main

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"regexp"
	"strings"
)

// Salas privadas de dos personas.

var validRoom = regexp.MustCompile(`^[A-Z0-9]{4,8}$`)

func (h *hub) createRoom(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.WriteHeader(405)
		return
	}
	player, authorized := requireUser(w, r, h.db)
	if !authorized {
		return
	}
	room, _ := randomToken(3)
	room = strings.ToUpper(room[:6])
	token, e := randomToken(32)
	if e != nil {
		http.Error(w, "internal error", 500)
		return
	}
	if h.inTx(w, r, func(ctx context.Context, tx *sql.Tx) error {
		if _, err := tx.ExecContext(ctx, `INSERT INTO game_rooms(id,invite_hash,owner_id) VALUES($1,$2,$3)`, room, hashToken(token), player); err != nil {
			return refuse(http.StatusConflict, "room creation failed")
		}
		if err := addMember(ctx, tx, room, player); err != nil {
			return err
		}
		_, err := tx.ExecContext(ctx, `INSERT INTO matches(id) VALUES($1)`, room)
		return err
	}) {
		jsonOut(w, http.StatusCreated, map[string]string{"room": room, "token": token})
	}
}

func (h *hub) joinRoom(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.WriteHeader(405)
		return
	}
	player, authorized := requireUser(w, r, h.db)
	if !authorized {
		return
	}
	var in struct {
		Room  string `json:"room"`
		Token string `json:"token"`
	}
	if !body(w, r, &in) {
		return
	}
	in.Room = strings.ToUpper(in.Room)
	if !validRoom.MatchString(in.Room) || len(in.Token) < 32 {
		http.Error(w, "invalid invitation", 400)
		return
	}
	role := "guest"
	if h.inTx(w, r, func(ctx context.Context, tx *sql.Tx) error {
		owner, err := lockInvitedRoom(ctx, tx, in.Room, in.Token)
		if err != nil {
			return err
		}
		if owner == player {
			role = "owner"
		}
		// Volver desde otro equipo recupera el lugar propio; nunca suma una tercera persona.
		if member, err := isMember(ctx, tx, in.Room, player); err != nil || member {
			return err
		}
		return takeSeat(ctx, tx, in.Room, player)
	}) {
		jsonOut(w, http.StatusOK, map[string]string{"room": in.Room, "playerId": player, "roleSlot": role})
	}
}

// lockInvitedRoom comprueba la invitación y aparta la sala hasta terminar, para que dos personas no tomen el mismo lugar.
func lockInvitedRoom(ctx context.Context, tx *sql.Tx, room, invite string) (owner string, err error) {
	err = tx.QueryRowContext(ctx, `SELECT owner_id FROM game_rooms WHERE id=$1 AND invite_hash=$2 AND status='open' FOR UPDATE`, room, hashToken(invite)).Scan(&owner)
	if errors.Is(err, sql.ErrNoRows) {
		return "", refuse(http.StatusForbidden, "invitation denied")
	}
	return owner, err
}

// roomSignupDays es el plazo en que la invitación de una sala sirve para crear una cuenta sin código alfa.
// Entrar con una cuenta que ya existe no caduca.
const roomSignupDays = 7

func recentRoom(ctx context.Context, tx *sql.Tx, room string) error {
	var recent bool
	if err := tx.QueryRowContext(ctx, `SELECT created_at > now() - make_interval(days => $2) FROM game_rooms WHERE id=$1`, room, roomSignupDays).Scan(&recent); err != nil {
		return err
	}
	if !recent {
		return refuse(http.StatusForbidden, "room invitation expired")
	}
	return nil
}

// takeSeat exige la sala apartada con lockInvitedRoom.
func takeSeat(ctx context.Context, tx *sql.Tx, room, player string) error {
	if err := hasFreeSeat(ctx, tx, room); err != nil {
		return err
	}
	return addMember(ctx, tx, room, player)
}

func hasFreeSeat(ctx context.Context, tx *sql.Tx, room string) error {
	var count int
	if err := tx.QueryRowContext(ctx, `SELECT count(*) FROM room_members WHERE room_id=$1`, room).Scan(&count); err != nil {
		return err
	}
	if count >= 2 {
		return refuse(http.StatusForbidden, "room unavailable")
	}
	return nil
}

func addMember(ctx context.Context, tx *sql.Tx, room, player string) error {
	_, err := tx.ExecContext(ctx, `INSERT INTO room_members(room_id,user_id) VALUES($1,$2)`, room, player)
	return err
}

func (h *hub) progress(w http.ResponseWriter, r *http.Request) {
	player, authorized := requireUser(w, r, h.db)
	if !authorized {
		return
	}
	if r.Method == http.MethodGet {
		rows, e := h.db.QueryContext(r.Context(), `SELECT district,level,completed FROM player_progress WHERE player_id=$1 ORDER BY district,level`, player)
		if e != nil {
			databaseError(w, e)
			return
		}
		defer rows.Close()
		out := []map[string]any{}
		for rows.Next() {
			var d, l int
			var c bool
			if rows.Scan(&d, &l, &c) == nil {
				out = append(out, map[string]any{"district": d, "level": l, "completed": c})
			}
		}
		jsonOut(w, 200, out)
		return
	}
	w.WriteHeader(http.StatusMethodNotAllowed)
}
