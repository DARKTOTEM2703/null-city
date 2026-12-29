package main

import (
	"context"
	"database/sql"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gorilla/websocket"
	_ "github.com/jackc/pgx/v5/stdlib"
)

func main() {
	if len(os.Args) > 1 {
		switch os.Args[1] {
		case "migrate":
			runMigrateCommand()
			return
		case "migrate-cloud":
			runCloudMigrateCommand()
			return
		case "revoke-alpha-invite":
			runRevokeAlphaInviteCommand()
			return
		}
	}
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL is required")
	}
	if os.Getenv("APP_ENV") == "production" {
		if !alphaInvitesConfigured() {
			log.Fatal("production requires two distinct alpha invitation codes of at least 32 bytes")
		}
		if err := validateProductionDatabaseURL(dbURL); err != nil {
			log.Fatal("production database URL validation failed: ", err)
		}
	}
	db, e := sql.Open("pgx", dbURL)
	if e != nil {
		log.Fatal("database initialization failed")
	}
	defer db.Close()
	db.SetMaxOpenConns(5)
	db.SetMaxIdleConns(2)
	db.SetConnMaxIdleTime(5 * time.Minute)
	db.SetConnMaxLifetime(30 * time.Minute)
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if e = db.PingContext(ctx); e != nil {
		log.Fatal("database connection failed")
	}
	h := &hub{rooms: map[string]map[*websocket.Conn]string{}, pendingHugs: map[string]string{}, db: db}
	addr := os.Getenv("ADDR")
	if addr == "" {
		port := os.Getenv("PORT")
		if port == "" {
			port = "8080"
		}
		addr = ":" + port
	}
	server := &http.Server{Addr: addr, Handler: h.routes(), ReadHeaderTimeout: 10 * time.Second, ReadTimeout: 30 * time.Second, IdleTimeout: 2 * time.Minute, MaxHeaderBytes: 16 << 10}
	// Cloud Run avisa con SIGTERM antes de cambiar de revisión: se terminan las peticiones en curso y los clientes se reconectan.
	stop, release := signal.NotifyContext(context.Background(), syscall.SIGTERM, os.Interrupt)
	defer release()
	finished := make(chan struct{})
	go func() {
		defer close(finished)
		<-stop.Done()
		h.closeAllSockets()
		grace, done := context.WithTimeout(context.Background(), 8*time.Second)
		defer done()
		_ = server.Shutdown(grace)
	}()
	if e = server.ListenAndServe(); !errors.Is(e, http.ErrServerClosed) {
		log.Fatal(e)
	}
	<-finished
}
