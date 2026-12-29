package main

import (
	"net/http"
	"strings"
	"sync"
	"time"
)

// Límites de uso.

type rateEntry struct {
	start time.Time
	count int
}

type requestLimiter struct {
	mu      sync.Mutex
	entries map[string]rateEntry
	swept   time.Time
}

func (l *requestLimiter) allowAt(key string, now time.Time) bool {
	return l.allowLimitAt(key, now, 120)
}

func (l *requestLimiter) allowLimitAt(key string, now time.Time, limit int) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.entries == nil {
		l.entries = make(map[string]rateEntry)
	}
	if now.Sub(l.swept) >= time.Minute || len(l.entries) >= 4096 {
		l.swept = now
		for candidate, entry := range l.entries {
			if now.Sub(entry.start) >= time.Minute {
				delete(l.entries, candidate)
			}
		}
	}
	e, exists := l.entries[key]
	if !exists && len(l.entries) >= 4096 {
		return false
	}
	if !exists || now.Sub(e.start) >= time.Minute {
		e = rateEntry{start: now}
	}
	e.count++
	l.entries[key] = e
	return e.count <= limit
}

type wsMessageLimiter struct {
	start time.Time
	count int
}

func (l *wsMessageLimiter) allow(now time.Time) bool {
	if l.start.IsZero() || now.Sub(l.start) >= time.Second {
		l.start, l.count = now, 0
	}
	l.count++
	return l.count <= 60
}

// sessionKeys recuerda de quién es cada sesión solo para contar su uso, nunca para autorizar.
// Así un extraño puede agotar el cupo anónimo, pero no el de quien ya está jugando.
type sessionKeys struct {
	mu   sync.Mutex
	seen map[string]string
}

func (k *sessionKeys) get(hash string) (string, bool) {
	k.mu.Lock()
	defer k.mu.Unlock()
	player, ok := k.seen[hash]
	return player, ok
}

func (k *sessionKeys) put(hash, player string) {
	k.mu.Lock()
	defer k.mu.Unlock()
	if k.seen == nil || len(k.seen) >= 4096 {
		k.seen = map[string]string{}
	}
	k.seen[hash] = player
}

// forget se llama al revocar: un token robado que ya no vale no debe gastar el cupo de su dueño.
func (k *sessionKeys) forget(player string) {
	k.mu.Lock()
	defer k.mu.Unlock()
	for hash, owner := range k.seen {
		if owner == player {
			delete(k.seen, hash)
		}
	}
}

// Cupos compartidos y separados: agotar uno no cierra los otros.
const (
	anonymousKey      = "anonymous"
	unknownSessionKey = "unknown-session"
	socketKey         = "socket"
)

// Las cabeceras de IP las puede inventar quien llama: sin sesión, todo el mundo comparte un solo cupo acotado.
func (h *hub) requestAllowed(l *requestLimiter, r *http.Request, now time.Time) bool {
	if r.URL.Path == "/ws" {
		// El navegador no puede mandar la sesión al abrir el WebSocket; se identifica después, ya conectado.
		return l.allowAt(socketKey, now)
	}
	token, bearer := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	token = strings.TrimSpace(token)
	if !bearer || len(token) < 64 || len(token) > 128 {
		return l.allowAt(anonymousKey, now)
	}
	hash := hashToken(token)
	if player, ok := h.sessions.get(hash); ok {
		return l.allowAt("player:"+player, now)
	}
	// Un token desconocido gasta su propio cupo antes de tocar la base.
	if !l.allowAt(unknownSessionKey, now) {
		return false
	}
	if player, ok := sessionUser(r.Context(), h.db, r); ok {
		h.sessions.put(hash, player)
	}
	return true
}
