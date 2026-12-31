package main

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"embed"
	"encoding/hex"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/url"
	"os"
	"strings"
	"time"
)

// Migraciones y comandos explícitos. Nunca corren al iniciar el servicio.

//go:embed migrations/*.sql
var migrationFiles embed.FS

// Huella SHA-256 (en minúsculas) del único host de Neon donde se permite migrar; el nombre no se publica.
var alphaBranchMigrationHostHash = "a61f7956ab5cd687cc65cd1028568549f5007b5ff436fac9233a098eb1640bbb"

func migrate(ctx context.Context, db *sql.DB) error {
	if _, e := db.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS schema_migrations(version text PRIMARY KEY, checksum text, applied_at timestamptz NOT NULL DEFAULT now())`); e != nil {
		return e
	}
	if _, e := db.ExecContext(ctx, `ALTER TABLE schema_migrations ADD COLUMN IF NOT EXISTS checksum text`); e != nil {
		return e
	}
	entries, e := fs.ReadDir(migrationFiles, "migrations")
	if e != nil {
		return e
	}
	known := make(map[string]struct{}, len(entries))
	for _, entry := range entries {
		known[strings.TrimSuffix(entry.Name(), ".sql")] = struct{}{}
	}
	rows, e := db.QueryContext(ctx, `SELECT version FROM schema_migrations`)
	if e != nil {
		return e
	}
	for rows.Next() {
		var version string
		if e = rows.Scan(&version); e != nil {
			rows.Close()
			return e
		}
		if _, ok := known[version]; !ok {
			rows.Close()
			return fmt.Errorf("database contains unknown migration version %s; refusing to continue", version)
		}
	}
	if e = rows.Err(); e != nil {
		rows.Close()
		return e
	}
	rows.Close()
	for _, entry := range entries {
		version := strings.TrimSuffix(entry.Name(), ".sql")
		sqlBytes, e := migrationFiles.ReadFile("migrations/" + entry.Name())
		if e != nil {
			return e
		}
		checksum := migrationChecksum(sqlBytes)
		var recorded sql.NullString
		e = db.QueryRowContext(ctx, `SELECT checksum FROM schema_migrations WHERE version=$1`, version).Scan(&recorded)
		if e == nil {
			if recorded.Valid && recorded.String != checksum {
				return fmt.Errorf("migration checksum mismatch for %s; refusing to continue", version)
			}
			if !recorded.Valid {
				// Legacy rows have no recorded hash. This records the first verified baseline.
				if _, e = db.ExecContext(ctx, `UPDATE schema_migrations SET checksum=$2 WHERE version=$1 AND checksum IS NULL`, version, checksum); e != nil {
					return e
				}
			}
			continue
		}
		if e != sql.ErrNoRows {
			return e
		}
		tx, e := db.BeginTx(ctx, nil)
		if e != nil {
			return e
		}
		if _, e = tx.ExecContext(ctx, string(sqlBytes)); e == nil {
			_, e = tx.ExecContext(ctx, `INSERT INTO schema_migrations(version,checksum) VALUES($1,$2)`, version, checksum)
		}
		if e != nil {
			_ = tx.Rollback()
			return fmt.Errorf("migration %s: %w", version, e)
		}
		if e = tx.Commit(); e != nil {
			return e
		}
	}
	return nil
}

func migrationChecksum(raw []byte) string {
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:])
}

func validateMigrationTarget(raw string, acknowledged bool) error {
	if !acknowledged {
		return errors.New("explicit local migration acknowledgement required")
	}
	u, e := url.Parse(raw)
	if e != nil || u.Scheme != "postgres" && u.Scheme != "postgresql" {
		return errors.New("invalid PostgreSQL URL")
	}
	host := u.Hostname()
	if host != "localhost" && host != "127.0.0.1" && host != "::1" {
		return errors.New("only local disposable PostgreSQL is allowed")
	}
	if u.User == nil || !strings.Contains(strings.ToLower(u.Path), "test") {
		return errors.New("database name must include test")
	}
	return nil
}

func validateProductionDatabaseURL(raw string) error {
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "postgres" && u.Scheme != "postgresql") || u.Hostname() == "" || u.User == nil {
		return errors.New("invalid PostgreSQL connection URL")
	}
	if u.Query().Get("sslmode") != "verify-full" {
		return errors.New("TLS certificate and hostname verification are required")
	}
	if strings.EqualFold(u.Hostname(), "localhost") || net.ParseIP(u.Hostname()) != nil {
		return errors.New("production PostgreSQL must use a remote DNS hostname")
	}
	if !strings.HasSuffix(strings.ToLower(u.Hostname()), ".neon.tech") {
		return errors.New("production PostgreSQL must use a Neon DNS hostname")
	}
	return nil
}

func validateCloudMigrationTarget(raw string, acknowledged bool, expectedHost, expectedDatabase string) error {
	if !acknowledged {
		return errors.New("explicit cloud migration acknowledgement required")
	}
	if err := validateProductionDatabaseURL(raw); err != nil {
		return err
	}
	u, _ := url.Parse(raw)
	if !strings.EqualFold(expectedHost, u.Hostname()) || hashToken(strings.ToLower(u.Hostname())) != alphaBranchMigrationHostHash || strings.Contains(strings.ToLower(u.Hostname()), "-pooler") || expectedDatabase == "" || strings.TrimPrefix(u.Path, "/") != expectedDatabase {
		return errors.New("migration URL does not match the explicitly expected Neon host and database")
	}
	return nil
}

func runCloudMigrateCommand() {
	raw := os.Getenv("MIGRATION_DATABASE_URL")
	if err := validateCloudMigrationTarget(raw, os.Getenv("ALLOW_CLOUD_MIGRATIONS") == "YES", os.Getenv("MIGRATION_EXPECTED_HOST"), os.Getenv("MIGRATION_EXPECTED_DATABASE")); err != nil {
		log.Fatal("refusing cloud migration target: ", err)
	}
	u, _ := url.Parse(raw)
	database := strings.TrimPrefix(u.Path, "/")
	db, err := sql.Open("pgx", raw)
	if err != nil {
		log.Fatal("database initialization failed")
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if err = db.PingContext(ctx); err != nil {
		log.Fatal("Neon migration connection failed")
	}
	if err = migrate(ctx, db); err != nil {
		log.Fatal("Neon migration failed")
	}
	log.Printf("explicit Neon migration applied host=%s database=%s", u.Hostname(), database)
}

func runRevokeAlphaInviteCommand() {
	if os.Getenv("APP_ENV") != "production" || os.Getenv("ALLOW_ALPHA_INVITE_REVOCATION") != "YES" {
		log.Fatal("refusing invitation revocation without production mode and explicit acknowledgement")
	}
	raw := os.Getenv("DATABASE_URL")
	code := os.Getenv("NULLCITY_ALPHA_INVITE_TO_REVOKE")
	database := os.Getenv("MIGRATION_EXPECTED_DATABASE")
	if alphaInviteSlot(code) == 0 || database == "" {
		log.Fatal("refusing invitation revocation: code or expected database is not configured")
	}
	if err := validateCloudMigrationTarget(raw, true, os.Getenv("MIGRATION_EXPECTED_HOST"), database); err != nil {
		log.Fatal("refusing invitation revocation target: ", err)
	}
	db, err := sql.Open("pgx", raw)
	if err != nil {
		log.Fatal("database initialization failed")
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err = db.PingContext(ctx); err != nil {
		log.Fatal("Neon alpha connection failed")
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		log.Fatal("invitation revocation failed")
	}
	defer tx.Rollback()
	codeHash := hashToken(code)
	if _, err = tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(hashtext($1))`, codeHash); err != nil {
		log.Fatal("invitation revocation failed")
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO revoked_alpha_invites(code_hash) VALUES($1) ON CONFLICT DO NOTHING`, codeHash); err != nil {
		log.Fatal("invitation revocation failed")
	}
	if err = tx.Commit(); err != nil {
		log.Fatal("invitation revocation failed")
	}
	u, _ := url.Parse(raw)
	log.Printf("alpha invitation revoked host=%s database=%s slot=%d", u.Hostname(), database, alphaInviteSlot(code))
}

func runMigrateCommand() {
	raw := os.Getenv("MIGRATION_DATABASE_URL")
	if e := validateMigrationTarget(raw, os.Getenv("ALLOW_LOCAL_MIGRATIONS") == "YES"); e != nil {
		log.Fatal("refusing migration target: ", e)
	}
	db, e := sql.Open("pgx", raw)
	if e != nil {
		log.Fatal("database open failed")
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	if e = db.PingContext(ctx); e != nil {
		log.Fatal("local database ping failed")
	}
	if e = migrate(ctx, db); e != nil {
		log.Fatal("migration failed")
	}
	log.Print("local migrations applied")
}
