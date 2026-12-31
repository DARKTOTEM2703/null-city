package main

import (
	"net"
	"net/http"
	"os"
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

// sourceCeiling es el tope de cada cupo compartido cuando además se cuenta por origen.
const sourceCeiling = 480

// clientSource devuelve el origen de la petición solo en Cloud Run, donde la última entrada de X-Forwarded-For la agrega Google.
// Las anteriores las puede inventar quien llama. Fuera de Cloud Run no se distingue el origen.
func clientSource(r *http.Request) string {
	if os.Getenv("K_SERVICE") == "" {
		return ""
	}
	values := r.Header.Values("X-Forwarded-For")
	if len(values) == 0 {
		return ""
	}
	entries := strings.Split(values[len(values)-1], ",")
	ip := net.ParseIP(strings.TrimSpace(entries[len(entries)-1]))
	if ip == nil {
		return ""
	}
	if ip.To4() == nil {
		ip = ip.Mask(net.CIDRMask(64, 128))
	}
	return ip.String()
}

func (l *requestLimiter) full(key string, now time.Time, limit int) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	e, exists := l.entries[key]
	return exists && now.Sub(e.start) < time.Minute && e.count >= limit
}

// allowShared cuenta un cupo sin sesión. Con origen conocido hay un tope por origen y un techo común más alto.
// El techo se revisa primero para que, ya lleno, no se sigan creando entradas por origen.
func (l *requestLimiter) allowShared(key, source string, now time.Time) bool {
	if source == "" {
		return l.allowAt(key, now)
	}
	if l.full(key, now, sourceCeiling) || !l.allowAt(key+"|"+source, now) {
		return false
	}
	return l.allowLimitAt(key, now, sourceCeiling)
}

// anonymousRoute separa los cupos para que agotar una ruta no cierre las demás.
func anonymousRoute(path string) string {
	switch path {
	case "/api/users", "/api/recovery", "/health/db":
		return anonymousKey + path
	}
	return anonymousKey
}

// Sin sesión los cupos son compartidos y acotados.
func (h *hub) requestAllowed(l *requestLimiter, r *http.Request, now time.Time) bool {
	if r.URL.Path == "/ws" {
		// El navegador no puede mandar la sesión al abrir el WebSocket; se identifica después, ya conectado.
		return l.allowShared(socketKey, clientSource(r), now)
	}
	token, bearer := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	token = strings.TrimSpace(token)
	if !bearer || len(token) < 64 || len(token) > 128 {
		return l.allowShared(anonymousRoute(r.URL.Path), clientSource(r), now)
	}
	hash := hashToken(token)
	if player, ok := h.sessions.get(hash); ok {
		return l.allowAt("player:"+player, now)
	}
	// Un token desconocido gasta su propio cupo antes de tocar la base.
	if !l.allowShared(unknownSessionKey, clientSource(r), now) {
		return false
	}
	if player, ok := sessionUser(r.Context(), h.db, r); ok {
		h.sessions.put(hash, player)
	}
	return true
}
