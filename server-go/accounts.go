package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/hex"
	"errors"
	"net/http"
	"os"
	"strings"
	"unicode/utf8"
)

// Cuentas: alta con invitación, sesión, perfil y recuperación.

func signupCodeConfigured() bool {
	return os.Getenv("APP_ENV") == "production" || os.Getenv("NULLCITY_ALPHA_INVITE_A") != "" || os.Getenv("NULLCITY_ALPHA_INVITE_B") != ""
}

func alphaInviteSlot(provided string) int {
	if len(provided) < 32 {
		return 0
	}
	for slot, key := range []string{"NULLCITY_ALPHA_INVITE_A", "NULLCITY_ALPHA_INVITE_B"} {
		want := os.Getenv(key)
		if len(want) >= 32 && len(provided) == len(want) && subtle.ConstantTimeCompare([]byte(provided), []byte(want)) == 1 {
			return slot + 1
		}
	}
	return 0
}

func alphaInvitesConfigured() bool {
	a, b := os.Getenv("NULLCITY_ALPHA_INVITE_A"), os.Getenv("NULLCITY_ALPHA_INVITE_B")
	return len(a) >= 32 && len(b) >= 32 && a != b
}

func randomToken(n int) (string, error) {
	b := make([]byte, n)
	if _, e := rand.Read(b); e != nil {
		return "", e
	}
	return hex.EncodeToString(b), nil
}

func hashToken(s string) string { h := sha256.Sum256([]byte(s)); return hex.EncodeToString(h[:]) }

func sessionUser(ctx context.Context, db *sql.DB, r *http.Request) (string, bool) {
	id, err := lookupSession(ctx, db, r)
	return id, err == nil
}

// lookupSession devuelve sql.ErrNoRows si la sesión no vale; cualquier otro error es de la base, no de la persona.
func lookupSession(ctx context.Context, db *sql.DB, r *http.Request) (string, error) {
	header := r.Header.Get("Authorization")
	if !strings.HasPrefix(header, "Bearer ") {
		return "", sql.ErrNoRows
	}
	token := strings.TrimSpace(strings.TrimPrefix(header, "Bearer "))
	if len(token) < 64 || len(token) > 128 {
		return "", sql.ErrNoRows
	}
	var id string
	err := db.QueryRowContext(ctx, `SELECT user_id FROM user_sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now()`, hashToken(token)).Scan(&id)
	return id, err
}

func requireUser(w http.ResponseWriter, r *http.Request, db *sql.DB) (string, bool) {
	id, err := lookupSession(r.Context(), db, r)
	if errors.Is(err, sql.ErrNoRows) {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
	} else if err != nil {
		http.Error(w, "session unavailable", http.StatusServiceUnavailable)
	}
	return id, err == nil
}

// freeAlphaSlot reserva uno de los dos lugares de la alfa que siga libre y sin revocar. El candado evita que dos altas simultáneas tomen el mismo.
func freeAlphaSlot(ctx context.Context, tx *sql.Tx) (int, error) {
	if err := lockKey(ctx, tx, "nullcity-alpha-registration-slots"); err != nil {
		return 0, err
	}
	for i, key := range []string{"NULLCITY_ALPHA_INVITE_A", "NULLCITY_ALPHA_INVITE_B"} {
		var taken bool
		if err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM revoked_alpha_invites WHERE code_hash=$1) OR EXISTS(SELECT 1 FROM app_users WHERE alpha_slot=$2)`, hashToken(os.Getenv(key)), i+1).Scan(&taken); err != nil {
			return 0, err
		}
		if !taken {
			return i + 1, nil
		}
	}
	return 0, refuse(http.StatusForbidden, "alpha registration unavailable")
}

func (h *hub) users(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.WriteHeader(405)
		return
	}
	var in struct {
		Name        string `json:"name"`
		SignupCode  string `json:"signupCode"`
		Room        string `json:"room"`
		InviteToken string `json:"inviteToken"`
	}
	if !body(w, r, &in) {
		return
	}
	in.Name = strings.TrimSpace(in.Name)
	if in.Name == "" || !storable(in.Name) || utf8.RuneCountInString(in.Name) > 40 {
		http.Error(w, "invalid profile", 400)
		return
	}
	guest := validRoom.MatchString(roomCode(in.Room)) && len(in.InviteToken) == 64
	slot := 0
	invitedOnly := false // Alta sin código alfa, solo con la invitación de sala.
	if signupCodeConfigured() {
		if slot = alphaInviteSlot(in.SignupCode); slot == 0 && !guest {
			http.Error(w, "valid unused alpha invitation or private room invitation required", http.StatusForbidden)
			return
		}
		invitedOnly = slot == 0
	}
	idEntropy, e1 := randomToken(16)
	token, e2 := randomToken(32)
	recoveryCode, e3 := randomToken(32)
	if errors.Join(e1, e2, e3) != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	id := "u" + idEntropy
	out := map[string]string{"id": id, "name": in.Name, "sessionToken": token, "recoveryCode": recoveryCode}
	if h.inTx(w, r, func(ctx context.Context, tx *sql.Tx) (err error) {
		if guest {
			out["room"], out["roleSlot"] = roomCode(in.Room), "guest"
			if _, err = lockInvitedRoom(ctx, tx, out["room"], in.InviteToken); err != nil {
				return err
			}
			if invitedOnly {
				if err = recentRoom(ctx, tx, out["room"]); err != nil {
					return err
				}
			}
			if err = hasFreeSeat(ctx, tx, out["room"]); err != nil {
				return err
			}
			if signupCodeConfigured() {
				if slot, err = freeAlphaSlot(ctx, tx); err != nil {
					return err
				}
			}
		} else if slot != 0 {
			if err = usableInvite(ctx, tx, in.SignupCode); err != nil {
				return err
			}
		}
		if err = createAccount(ctx, tx, id, in.Name, slot, token, recoveryCode); err != nil || !guest {
			return err
		}
		return addMember(ctx, tx, out["room"], id)
	}) {
		jsonOut(w, http.StatusCreated, out)
	}
}

// usableInvite se comprueba con candado: una revocación simultánea siempre gana.
func usableInvite(ctx context.Context, tx *sql.Tx, code string) error {
	if err := lockKey(ctx, tx, hashToken(code)); err != nil {
		return err
	}
	var revoked bool
	if err := tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM revoked_alpha_invites WHERE code_hash=$1)`, hashToken(code)).Scan(&revoked); err != nil {
		return err
	}
	if revoked {
		return refuse(http.StatusForbidden, "valid unused alpha invitation required")
	}
	return nil
}

// createAccount guarda a la persona con su primera sesión y su código de recuperación. De los secretos solo queda el hash.
func createAccount(ctx context.Context, tx *sql.Tx, id, name string, slot int, session, recovery string) error {
	if _, err := tx.ExecContext(ctx, `INSERT INTO app_users(id,display_name,alpha_slot) VALUES($1,$2,NULLIF($3::int,0))`, id, name, slot); err != nil {
		if slot != 0 {
			return refuse(http.StatusForbidden, "alpha invitation already used")
		}
		return err
	}
	if err := addSession(ctx, tx, id, session); err != nil {
		return err
	}
	_, err := tx.ExecContext(ctx, `INSERT INTO user_recovery_codes(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '1 year')`, id, hashToken(recovery))
	return err
}

func addSession(ctx context.Context, tx *sql.Tx, id, token string) error {
	_, err := tx.ExecContext(ctx, `INSERT INTO user_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')`, hashToken(token), id)
	return err
}

func (h *hub) recovery(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	var in struct {
		RecoveryCode string `json:"recoveryCode"`
	}
	if !body(w, r, &in) || len(in.RecoveryCode) != 64 {
		http.Error(w, "recovery unavailable", http.StatusUnauthorized)
		return
	}
	newSession, err := randomToken(32)
	if err != nil {
		http.Error(w, "recovery unavailable", 500)
		return
	}
	newRecovery, err := randomToken(32)
	if err != nil {
		http.Error(w, "recovery unavailable", 500)
		return
	}
	tx, err := h.db.BeginTx(r.Context(), nil)
	if err != nil {
		http.Error(w, "recovery unavailable", 503)
		return
	}
	defer tx.Rollback()
	var id, displayName string
	err = tx.QueryRowContext(r.Context(), `SELECT c.user_id,u.display_name FROM user_recovery_codes c JOIN app_users u ON u.id=c.user_id WHERE c.token_hash=$1 AND c.revoked_at IS NULL AND c.expires_at>now() FOR UPDATE OF c`, hashToken(in.RecoveryCode)).Scan(&id, &displayName)
	if errors.Is(err, sql.ErrNoRows) {
		http.Error(w, "recovery code invalid or already used", http.StatusUnauthorized)
		return
	}
	if err != nil {
		http.Error(w, "recovery unavailable", http.StatusServiceUnavailable)
		return
	}
	if _, err = tx.ExecContext(r.Context(), `UPDATE user_sessions SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL`, id); err != nil {
		http.Error(w, "recovery unavailable", 503)
		return
	}
	if err = addSession(r.Context(), tx, id, newSession); err != nil {
		http.Error(w, "recovery unavailable", 503)
		return
	}
	if _, err = tx.ExecContext(r.Context(), `UPDATE user_recovery_codes SET token_hash=$2,created_at=now(),expires_at=now()+interval '1 year' WHERE user_id=$1`, id, hashToken(newRecovery)); err != nil {
		http.Error(w, "recovery unavailable", 503)
		return
	}
	if err = tx.Commit(); err != nil {
		http.Error(w, "recovery unavailable", 503)
		return
	}
	h.endSessions(id)
	jsonOut(w, http.StatusOK, map[string]string{"id": id, "name": displayName, "sessionToken": newSession, "recoveryCode": newRecovery})
}

func (h *hub) session(w http.ResponseWriter, r *http.Request) {
	id, ok := requireUser(w, r, h.db)
	if !ok {
		return
	}
	if r.Method == http.MethodDelete {
		_, e := h.db.ExecContext(r.Context(), `UPDATE user_sessions SET revoked_at=now() WHERE token_hash=$1`, hashToken(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")))
		if e != nil {
			http.Error(w, "session error", 500)
			return
		}
		h.endSessions(id)
		w.WriteHeader(204)
		return
	}
	if r.Method != http.MethodGet {
		w.WriteHeader(405)
		return
	}
	var name string
	if h.db.QueryRowContext(r.Context(), `SELECT display_name FROM app_users WHERE id=$1`, id).Scan(&name) != nil {
		http.Error(w, "profile not found", 404)
		return
	}
	jsonOut(w, 200, map[string]string{"id": id, "name": name})
}

// endSessions olvida y desconecta a alguien cuya sesión se acaba de revocar en la base.
func (h *hub) endSessions(player string) {
	h.sessions.forget(player)
	h.revokePlayerSockets(player)
}
