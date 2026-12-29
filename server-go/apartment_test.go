package main

import (
	"encoding/json"
	"fmt"
	"strings"
	"testing"
)

func TestRelayRewardBuysEveryApartmentItem(t *testing.T) {
	total := 0
	for _, cost := range apartmentPrices {
		total += cost
	}
	if total > relayReward {
		t.Fatalf("all items cost %d but a player only ever earns %d", total, relayReward)
	}
}

func TestFullCitySaveIsAccepted(t *testing.T) {
	quests := map[string]questSave{}
	for d := 1; d <= 22; d++ {
		quests[fmt.Sprintf("d%02d", d)] = questSave{Opened: []int{1, 2, 3, 4, 5, 6}, Step: 6}
	}
	for _, id := range []string{"cafe", "sesion", "permisos", "inyeccion", "config", "cifrado", "huellas"} {
		quests[id] = questSave{Opened: []int{1, 2, 3}, Step: 2}
	}
	review := map[string][3]int{}
	for d := 1; d <= 22; d++ {
		for i := 1; i <= 6; i++ {
			review[fmt.Sprintf("%d-%d", d, i)] = [3]int{5, 99_999_999, 99}
		}
	}
	full := gameSave{Story: "done", Place: "balcony", Done: []string{"final-1"}, Quests: quests, Review: review}
	if !validGameSave(full) {
		t.Fatal("a save with all twenty-two districts and their reviews must fit the server limits")
	}
	// PostgreSQL guarda jsonb con un espacio tras cada coma y dos puntos; el tope es de 8192 bytes.
	raw, _ := json.Marshal(full)
	if stored := len(raw) + strings.Count(string(raw), ",") + strings.Count(string(raw), ":"); stored > 7600 {
		t.Fatalf("a complete save takes %d bytes and leaves no margin", stored)
	}
	for id, m := range map[string][3]int{"1-7": {}, "x-1": {}, "1-1": {6, 0, 0}, "1-2": {0, -1, 0}, "1-3": {0, 0, 100}} {
		if validReview(map[string][3]int{id: m}) {
			t.Errorf("review %s %v must be rejected", id, m)
		}
	}
}
