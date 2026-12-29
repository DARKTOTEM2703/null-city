package main

import (
	"fmt"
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
	if !validGameSave(gameSave{Story: "done", Place: "home", Done: []string{"final-1"}, Quests: quests}) {
		t.Fatal("a save with all twenty-two districts must fit the server limits")
	}
}
