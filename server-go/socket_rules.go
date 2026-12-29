package main

import (
	"regexp"
	"unicode/utf8"
)

// Qué mensajes se aceptan y con qué forma. Nada de aquí concede progreso.

// Las acciones que una persona puede enviar. Todo lo demás se ignora.
var wsActions = map[string]bool{
	"activate-relay":    true,
	"apartment-changed": true,
	"sit":               true,
	"dance":             true,
	"study-pair":        true,
	"go-home":           true,
	"go-cafe":           true,
	"go-roof":           true,
	"go-balcony":        true,
	"hug-request":       true,
	"hug-accept":        true,
	"hug-decline":       true,
	"talk-to-nova":      true,
	"inspect-terminal":  true,
	"generator-plan":    true,
	"generator-review":  true,
	"generator-run":     true,
	"robot-plan":        true,
	"robot-review":      true,
	"robot-run":         true,
	"robot-swap":        true,
	"vault-query":       true,
	"duo-state":         true,
}

var robotProgramPattern = regexp.MustCompile(`^[FRL]{1,8}$`)

// Escena desde la que se mueve cada persona; vacío lo envían clientes anteriores.
func validPlace(place string) bool {
	switch place {
	case "", "home", "city", "cafe", "roof", "balcony":
		return true
	}
	return false
}

func validRobotProgram(program string) bool {
	return robotProgramPattern.MatchString(program)
}

// Data Vault cooperativo: solo se retransmite texto acotado entre los dos miembros; el servidor nunca
// ejecuta SQL ni concede progreso por estos mensajes.
func validVaultData(action, data string) bool {
	if action != "vault-query" || len(data) == 0 || len(data) > 800 || !utf8.ValidString(data) {
		return false
	}
	for _, r := range data {
		if r < 0x20 && r != '\n' && r != '\t' {
			return false
		}
	}
	return true
}

// Ronda de puertas: semilla, ronda, puerta y si está sujeta. Solo se retransmite; no concede progreso.
var duoStatePattern = regexp.MustCompile(`^[0-9]{1,6}\.[0-4]\.[0-5]\.[01]$`)

func validGeneratorConfig(config string) bool {
	return len(config) == 3 && (config[0] == '0' || config[0] == '1') && (config[1] == '0' || config[1] == '1') && (config[2] == '0' || config[2] == '1')
}

// validActionData revisa la forma de lo que acompaña a cada acción.
func validActionData(action, data string) bool {
	switch action {
	case "robot-plan", "robot-review":
		return validRobotProgram(data)
	case "generator-plan", "generator-review":
		return validGeneratorConfig(data)
	case "vault-query":
		return validVaultData(action, data)
	case "duo-state":
		return duoStatePattern.MatchString(data)
	}
	return true
}
