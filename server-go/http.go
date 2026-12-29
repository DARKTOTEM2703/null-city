package main

import (
	"context"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

// Rutas, orígenes permitidos y cabeceras.

func originAllowed(origin, configured string) bool {
	if origin == "" {
		return false
	}
	if strings.TrimSpace(configured) == "" {
		if os.Getenv("APP_ENV") == "production" {
			return false
		}
		return origin == "http://localhost:5173" || origin == "http://127.0.0.1:5173"
	}
	for _, candidate := range strings.Split(configured, ",") {
		if origin == strings.TrimSpace(candidate) {
			return true
		}
	}
	return false
}

func requestOriginAllowed(r *http.Request, configured string) bool {
	origin := r.Header.Get("Origin")
	if originAllowed(origin, configured) {
		return true
	}
	proto := r.Header.Get("X-Forwarded-Proto")
	return (proto == "http" || proto == "https") && origin == proto+"://"+r.Host
}

func setSecurityHeaders(w http.ResponseWriter) {
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
	w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss:; worker-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'")
	w.Header().Set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()")
	w.Header().Set("X-Frame-Options", "DENY")
}

func jsonOut(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// databaseError deja la causa en el registro del servidor; a quien juega no se le cuentan detalles.
func databaseError(w http.ResponseWriter, err error) {
	log.Printf("database error: %v", err)
	http.Error(w, "database error", http.StatusInternalServerError)
}

func body(w http.ResponseWriter, r *http.Request, v any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 8192)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if decoder.Decode(v) != nil {
		http.Error(w, "invalid request", 400)
		return false
	}
	var extra any
	if err := decoder.Decode(&extra); err != io.EOF {
		http.Error(w, "invalid request", 400)
		return false
	}
	return true
}

func (h *hub) routes() http.Handler {
	mux := http.NewServeMux()
	limiter := &requestLimiter{entries: map[string]rateEntry{}}
	mux.HandleFunc("/health", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) })
	mux.HandleFunc("/health/db", h.healthDB)
	mux.HandleFunc("/api/users", h.users)
	mux.HandleFunc("/api/recovery", h.recovery)
	mux.HandleFunc("/api/session", h.session)
	mux.HandleFunc("/api/rooms", h.createRoom)
	mux.HandleFunc("/api/rooms/join", h.joinRoom)
	mux.HandleFunc("/api/progress", h.progress)
	mux.HandleFunc("/api/story/checkpoint", h.storyCheckpoint)
	mux.HandleFunc("/api/save", h.playerSave)
	mux.HandleFunc("/api/apartment", h.apartment)
	mux.HandleFunc("/api/apartment/purchase", h.apartmentPurchase)
	mux.HandleFunc("/api/notebook", h.notebook)
	mux.HandleFunc("/api/notebook/", h.notebookItem)
	mux.HandleFunc("/api/notebook/practice", h.notebookPractice)
	mux.HandleFunc("/api/workspace/tasks", h.workspaceTasks)
	mux.HandleFunc("/api/workspace/tasks/", h.workspaceTaskItem)
	mux.HandleFunc("/api/preferences", h.preferences)
	mux.HandleFunc("/ws", h.ws)
	mux.HandleFunc("/", h.web)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// CORS va antes del limitador: sin estas cabeceras el navegador oculta el 429 como "Failed to fetch".
		origin := r.Header.Get("Origin")
		if requestOriginAllowed(r, os.Getenv("NULLCITY_ALLOWED_ORIGINS")) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
			// El juego vive en otro origen: sin esto, cada petición viaja dos veces.
			w.Header().Set("Access-Control-Max-Age", "7200")
			w.Header().Set("Vary", "Origin")
		}
		// La consulta previa CORS no lleva sesión ni toca la base: si gastara cupo, agotaría el anónimo compartido.
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if r.URL.Path != "/health" && !h.requestAllowed(limiter, r, time.Now()) {
			http.Error(w, "rate limit exceeded", http.StatusTooManyRequests)
			return
		}
		mux.ServeHTTP(w, r)
	})
}

func (h *hub) healthDB(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
	defer cancel()
	if h.db.PingContext(ctx) != nil {
		http.Error(w, "database unavailable", 503)
		return
	}
	jsonOut(w, 200, map[string]string{"database": "connected"})
}
