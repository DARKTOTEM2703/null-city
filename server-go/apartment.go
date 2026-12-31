package main

import (
	"context"
	"errors"
	"net/http"
	"strings"
)

// Hogar compartido: decoración, monedas y la recompensa del relé.

// Las 20 monedas del relé alcanzan para todo: es la única fuente y se cobra una sola vez.
var apartmentPrices = map[string]int{"sofa-neon": 10, "lamp-cyan": 4, "bot-rose": 6}

const relayReward = 20

func isDefaultApartmentItem(id string) bool {
	return id == "sofa-basic" || id == "lamp-warm" || id == "bot-cyan"
}

func validApartmentChoice(kind, id string) bool {
	switch kind {
	case "furniture":
		return id == "sofa-basic" || id == "sofa-neon"
	case "lighting":
		return id == "lamp-warm" || id == "lamp-cyan"
	case "pet":
		return id == "bot-cyan" || id == "bot-rose"
	default:
		return false
	}
}

func apartmentCatalog() []map[string]any {
	return []map[string]any{
		{"id": "sofa-neon", "name": "Sofá neon", "cost": apartmentPrices["sofa-neon"]},
		{"id": "lamp-cyan", "name": "Lámpara cian", "cost": apartmentPrices["lamp-cyan"]},
		{"id": "bot-rose", "name": "Mascota bot rosa", "cost": apartmentPrices["bot-rose"]},
	}
}

// A one-time co-op reward is granted only after both authenticated room members contribute.
func (h *hub) contributeApartmentMission(ctx context.Context, room, player, mission string, reward int) (bool, error) {
	tx, err := h.db.BeginTx(ctx, nil)
	if err != nil {
		return false, err
	}
	defer tx.Rollback()
	var locked string
	if err := tx.QueryRowContext(ctx, `SELECT id FROM game_rooms WHERE id=$1 AND status='open' FOR UPDATE`, room).Scan(&locked); err != nil {
		return false, err
	}
	var member bool
	if err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM room_members WHERE room_id=$1 AND user_id=$2)`, room, player).Scan(&member); err != nil || !member {
		if err != nil {
			return false, err
		}
		return false, errors.New("player is not a room member")
	}
	if _, err := tx.ExecContext(ctx, `INSERT INTO apartment_mission_contributions(room_id,mission_id,player_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`, room, mission, player); err != nil {
		return false, err
	}
	var contributions int
	if err := tx.QueryRowContext(ctx, `SELECT count(*) FROM apartment_mission_contributions c JOIN room_members m ON m.room_id=c.room_id AND m.user_id=c.player_id WHERE c.room_id=$1 AND c.mission_id=$2`, room, mission).Scan(&contributions); err != nil {
		return false, err
	}
	if contributions < 2 {
		return false, tx.Commit()
	}
	rows, err := tx.QueryContext(ctx, `SELECT user_id FROM room_members WHERE room_id=$1 ORDER BY user_id`, room)
	if err != nil {
		return false, err
	}
	players := []string{}
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return false, err
		}
		players = append(players, id)
	}
	if err := rows.Err(); err != nil {
		rows.Close()
		return false, err
	}
	rows.Close()
	if len(players) != 2 {
		return false, tx.Commit()
	}
	awarded := false
	for _, id := range players {
		result, err := tx.ExecContext(ctx, `INSERT INTO apartment_reward_claims(room_id,mission_id,player_id,coins) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`, room, mission, id, reward)
		if err != nil {
			return false, err
		}
		inserted, err := result.RowsAffected()
		if err != nil {
			return false, err
		}
		if inserted == 1 {
			if _, err := tx.ExecContext(ctx, `INSERT INTO player_wallets(player_id,coins) VALUES($1,$2) ON CONFLICT(player_id) DO UPDATE SET coins=player_wallets.coins+EXCLUDED.coins,updated_at=now()`, id, reward); err != nil {
				return false, err
			}
			awarded = true
		}
	}
	if err := tx.Commit(); err != nil {
		return false, err
	}
	return awarded, nil
}

func (h *hub) apartment(w http.ResponseWriter, r *http.Request) {
	player, authorized := requireUser(w, r, h.db)
	if !authorized {
		return
	}
	if r.Method != http.MethodGet && r.Method != http.MethodPut {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	if r.Method == http.MethodPut {
		h.saveApartment(w, r, player)
		return
	}
	h.readApartment(w, r, player)
}

func (h *hub) saveApartment(w http.ResponseWriter, r *http.Request, player string) {
	var in struct {
		Room        string `json:"room"`
		FurnitureID string `json:"furnitureId"`
		LightingID  string `json:"lightingId"`
		PetStyle    string `json:"petStyle"`
	}
	if !body(w, r, &in) {
		return
	}
	room := strings.ToUpper(strings.TrimSpace(in.Room))
	if !validRoom.MatchString(room) || !validApartmentChoice("furniture", in.FurnitureID) || !validApartmentChoice("lighting", in.LightingID) || !validApartmentChoice("pet", in.PetStyle) {
		http.Error(w, "invalid apartment setting", 400)
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if err != nil {
		databaseError(w, err)
		return
	}
	defer tx.Rollback()
	if err := memberOnly(r.Context(), tx, room, player); err != nil {
		respondError(w, err)
		return
	}
	for _, item := range []string{in.FurnitureID, in.LightingID, in.PetStyle} {
		if isDefaultApartmentItem(item) {
			continue
		}
		var unlocked bool
		if err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM room_apartment_unlocks WHERE room_id=$1 AND item_id=$2)`, room, item).Scan(&unlocked); err != nil {
			databaseError(w, err)
			return
		}
		if !unlocked {
			http.Error(w, "apartment item is locked", 403)
			return
		}
	}
	_, err = tx.ExecContext(r.Context(), `INSERT INTO room_apartments(room_id) VALUES($1) ON CONFLICT DO NOTHING`, room)
	if err == nil {
		_, err = tx.ExecContext(r.Context(), `UPDATE room_apartments SET furniture_id=$2,lighting_id=$3,pet_style=$4,updated_by=$5,updated_at=now() WHERE room_id=$1`, room, in.FurnitureID, in.LightingID, in.PetStyle, player)
	}
	if err != nil {
		databaseError(w, err)
		return
	}
	if err = tx.Commit(); err != nil {
		databaseError(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *hub) readApartment(w http.ResponseWriter, r *http.Request, player string) {
	room := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("room")))

	if !validRoom.MatchString(room) {
		http.Error(w, "invalid room", 400)
		return
	}
	if err := memberOnly(r.Context(), h.db, room, player); err != nil {
		respondError(w, err)
		return
	}
	if _, err := h.db.ExecContext(r.Context(), `INSERT INTO room_apartments(room_id) VALUES($1) ON CONFLICT DO NOTHING`, room); err != nil {
		databaseError(w, err)
		return
	}
	if _, err := h.db.ExecContext(r.Context(), `INSERT INTO player_wallets(player_id) VALUES($1) ON CONFLICT DO NOTHING`, player); err != nil {
		databaseError(w, err)
		return
	}
	var furniture, lighting, pet string
	if err := h.db.QueryRowContext(r.Context(), `SELECT furniture_id,lighting_id,pet_style FROM room_apartments WHERE room_id=$1`, room).Scan(&furniture, &lighting, &pet); err != nil {
		databaseError(w, err)
		return
	}
	var coins int
	if err := h.db.QueryRowContext(r.Context(), `SELECT coins FROM player_wallets WHERE player_id=$1`, player).Scan(&coins); err != nil {
		databaseError(w, err)
		return
	}
	rows, err := h.db.QueryContext(r.Context(), `SELECT item_id FROM room_apartment_unlocks WHERE room_id=$1 ORDER BY item_id`, room)
	if err != nil {
		databaseError(w, err)
		return
	}
	unlocks := []string{}
	for rows.Next() {
		var item string
		if rows.Scan(&item) == nil {
			unlocks = append(unlocks, item)
		}
	}
	rows.Close()
	jsonOut(w, 200, map[string]any{"room": room, "furnitureId": furniture, "lightingId": lighting, "petStyle": pet, "coins": coins, "unlocks": unlocks, "catalog": apartmentCatalog()})
}

func (h *hub) apartmentPurchase(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	player, authorized := requireUser(w, r, h.db)
	if !authorized {
		return
	}
	var in struct {
		Room   string `json:"room"`
		ItemID string `json:"itemId"`
	}
	if !body(w, r, &in) {
		return
	}
	in.Room = strings.ToUpper(strings.TrimSpace(in.Room))
	cost, offered := apartmentPrices[in.ItemID]
	if !validRoom.MatchString(in.Room) || !offered {
		http.Error(w, "invalid apartment item", 400)
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if err != nil {
		databaseError(w, err)
		return
	}
	defer tx.Rollback()
	if err := memberOnly(r.Context(), tx, in.Room, player); err != nil {
		respondError(w, err)
		return
	}
	// Si las dos personas compran a la vez, la segunda espera aquí y ve que ya está desbloqueado.
	if _, err = tx.ExecContext(r.Context(), `SELECT 1 FROM game_rooms WHERE id=$1 FOR UPDATE`, in.Room); err != nil {
		databaseError(w, err)
		return
	}
	var already bool
	if err = tx.QueryRowContext(r.Context(), `SELECT EXISTS(SELECT 1 FROM room_apartment_unlocks WHERE room_id=$1 AND item_id=$2)`, in.Room, in.ItemID).Scan(&already); err != nil {
		databaseError(w, err)
		return
	}
	if already {
		http.Error(w, "apartment item already unlocked", 409)
		return
	}
	if _, err = tx.ExecContext(r.Context(), `INSERT INTO player_wallets(player_id) VALUES($1) ON CONFLICT DO NOTHING`, player); err != nil {
		databaseError(w, err)
		return
	}
	var coins int
	if err = tx.QueryRowContext(r.Context(), `SELECT coins FROM player_wallets WHERE player_id=$1 FOR UPDATE`, player).Scan(&coins); err != nil {
		databaseError(w, err)
		return
	}
	if coins < cost {
		http.Error(w, "not enough coins", 409)
		return
	}
	if _, err = tx.ExecContext(r.Context(), `UPDATE player_wallets SET coins=coins-$2,updated_at=now() WHERE player_id=$1`, player, cost); err != nil {
		databaseError(w, err)
		return
	}
	if _, err = tx.ExecContext(r.Context(), `INSERT INTO room_apartment_unlocks(room_id,item_id,unlocked_by) VALUES($1,$2,$3)`, in.Room, in.ItemID, player); err != nil {
		databaseError(w, err)
		return
	}
	if err = tx.Commit(); err != nil {
		databaseError(w, err)
		return
	}
	jsonOut(w, 200, map[string]any{"itemId": in.ItemID, "coins": coins - cost})
}
