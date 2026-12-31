package main

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func TestTokenHashDoesNotExposeToken(t *testing.T) {
	a, _ := randomToken(32)
	if len(a) != 64 || hashToken(a) == a || hashToken(a) == hashToken(a+"x") {
		t.Fatal("session token hashing invariant failed")
	}
}

func TestSecurityHeaderPolicy(t *testing.T) {
	rr := httptest.NewRecorder()
	setSecurityHeaders(rr)
	csp := rr.Header().Get("Content-Security-Policy")
	for _, directive := range []string{"object-src 'none'", "frame-ancestors 'none'", "script-src 'self' 'wasm-unsafe-eval'"} {
		if !strings.Contains(csp, directive) {
			t.Fatalf("missing CSP directive %q", directive)
		}
	}
	if rr.Header().Get("X-Frame-Options") != "DENY" || rr.Header().Get("X-Content-Type-Options") != "nosniff" || rr.Header().Get("Permissions-Policy") != "camera=(), microphone=(self), geolocation=()" {
		t.Fatal("missing browser security headers")
	}
}

func TestStaticCachePolicyKeepsHTMLFreshAndFingerprintedAssetsImmutable(t *testing.T) {
	if got := staticCacheControl("index.html"); got != "no-cache, max-age=0, must-revalidate" {
		t.Fatalf("HTML cache policy = %q", got)
	}
	for _, name := range []string{
		"assets/index-BtA9cWoV.js",
		"assets/index-5q9d1YD6.css",
		"assets/cafe-lumen-interior-mwk_ojpe.webp",
		"assets/pglite-BFNLEMlP.wasm",
	} {
		if got := staticCacheControl(name); got != "public, max-age=31536000, immutable" {
			t.Errorf("fingerprinted asset %q cache policy = %q", name, got)
		}
	}
	if got := staticCacheControl("assets/unversioned.js"); got != "no-cache, max-age=0, must-revalidate" {
		t.Fatalf("unversioned asset cache policy = %q", got)
	}
}

func TestMigrationChecksumDetectsChangedSQL(t *testing.T) {
	original := migrationChecksum([]byte("CREATE TABLE sample(id int);"))
	changed := migrationChecksum([]byte("CREATE TABLE sample(id bigint);"))
	if original == changed || len(original) != 64 {
		t.Fatal("SHA-256 migration checksum did not detect changed SQL")
	}
}

func TestWorkspaceTaskValidationIsBounded(t *testing.T) {
	base := workspaceTaskPayload{Title: "Prepare a PR", Details: "Read the diff", Status: "todo", Priority: "normal", Visibility: "private"}
	if !validWorkspaceTask(base) {
		t.Fatal("valid private workspace task rejected")
	}
	for name, update := range map[string]func(*workspaceTaskPayload){
		"empty title":        func(p *workspaceTaskPayload) { p.Title = "  " },
		"oversized details":  func(p *workspaceTaskPayload) { p.Details = strings.Repeat("x", 3001) },
		"unknown status":     func(p *workspaceTaskPayload) { p.Status = "blocked" },
		"unknown priority":   func(p *workspaceTaskPayload) { p.Priority = "urgent" },
		"invalid date":       func(p *workspaceTaskPayload) { p.DueOn = "tomorrow" },
		"unknown visibility": func(p *workspaceTaskPayload) { p.Visibility = "public" },
	} {
		p := base
		update(&p)
		if validWorkspaceTask(p) {
			t.Errorf("accepted %s", name)
		}
	}
}

func TestWebSocketMessageRateAndSizePolicy(t *testing.T) {
	var limiter wsMessageLimiter
	now := time.Now()
	for i := 0; i < 60; i++ {
		if !limiter.allow(now.Add(time.Duration(i) * time.Millisecond)) {
			t.Fatalf("websocket message %d rejected below cap", i+1)
		}
	}
	if limiter.allow(now.Add(100 * time.Millisecond)) {
		t.Fatal("websocket message above per-second cap accepted")
	}
	if !limiter.allow(now.Add(time.Second)) {
		t.Fatal("websocket rate window did not reset")
	}
}

func TestRobotProgramPayloadAllowsOnlyBoundedDirections(t *testing.T) {
	for _, tc := range []struct {
		program string
		valid   bool
	}{{"RFFLF", true}, {"F", true}, {"", false}, {"FFFFFFFFF", false}, {"R;DROP", false}, {"R1F", false}, {" RFF", false}} {
		if got := validRobotProgram(tc.program); got != tc.valid {
			t.Errorf("validRobotProgram(%q)=%t want %t", tc.program, got, tc.valid)
		}
	}
}

func TestStoryCheckpointIsFromKnownNarrativeStates(t *testing.T) {
	for _, checkpoint := range []string{"wake", "nova", "mystery", "generator", "puzzle", "lesson", "practice", "reward", "social"} {
		if !validStoryCheckpoint(checkpoint) {
			t.Errorf("known checkpoint %q rejected", checkpoint)
		}
	}
	for _, checkpoint := range []string{"", "complete", "all-levels", "../wake", strings.Repeat("x", 128)} {
		if validStoryCheckpoint(checkpoint) {
			t.Errorf("unknown checkpoint %q accepted", checkpoint)
		}
	}
}

func TestGeneratorConfigPayloadIsExactlyThreeBinarySwitches(t *testing.T) {
	for _, tc := range []struct {
		config string
		valid  bool
	}{{"000", true}, {"101", true}, {"111", true}, {"", false}, {"10", false}, {"1010", false}, {"1x1", false}, {" 01", false}} {
		if got := validGeneratorConfig(tc.config); got != tc.valid {
			t.Errorf("validGeneratorConfig(%q)=%t want %t", tc.config, got, tc.valid)
		}
	}
}

func TestMigrationTargetRequiresLocalTestDatabaseAndAcknowledgement(t *testing.T) {
	for _, tc := range []struct {
		name, dsn string
		ack, want bool
	}{{"remote", "postgres://a:b@remote.invalid/prod", true, false}, {"production name", "postgres://a:b@127.0.0.1/prod", true, false}, {"no ack", "postgres://a:b@127.0.0.1/app_test", false, false}, {"safe", "postgres://a:b@localhost/app_test", true, true}} {
		t.Run(tc.name, func(t *testing.T) {
			if got := validateMigrationTarget(tc.dsn, tc.ack) == nil; got != tc.want {
				t.Fatalf("accepted=%t want %t", got, tc.want)
			}
		})
	}
}

func TestOriginAllowlistUsesExactConfiguredOrigins(t *testing.T) {
	if !originAllowed("http://localhost:5173", "") || !originAllowed("http://127.0.0.1:5173", "") {
		t.Fatal("loopback development origins should remain allowed by default")
	}
	if originAllowed("http://192.168.1.20:5173", "") {
		t.Fatal("LAN origin must not be allowed implicitly")
	}
	if !originAllowed("http://192.168.1.20:5173", "http://192.168.1.20:5173") {
		t.Fatal("explicit LAN origin should be allowed")
	}
	if originAllowed("http://192.168.1.21:5173", "http://192.168.1.20:5173") {
		t.Fatal("origin allowlist must match exactly")
	}
	if originAllowed("http://192.168.1.20:5173.evil.invalid", "http://192.168.1.20:5173") {
		t.Fatal("origin allowlist must not accept a suffix match")
	}
	if !originAllowed("https://null-city.example.vercel.app", "https://null-city.example.vercel.app") {
		t.Fatal("configured Vercel production origin should be accepted")
	}
	if originAllowed("https://attacker.vercel.app", "https://null-city.example.vercel.app") {
		t.Fatal("an unrelated Vercel origin must not be accepted")
	}
}

func TestProxySameOriginIsAcceptedForCloudRunWithoutWideCors(t *testing.T) {
	req := httptest.NewRequest(http.MethodGet, "https://nullcity-xyz-uc.a.run.app/", nil)
	req.Host = "nullcity-xyz-uc.a.run.app"
	req.Header.Set("Origin", "https://nullcity-xyz-uc.a.run.app")
	req.Header.Set("X-Forwarded-Proto", "https")
	if !requestOriginAllowed(req, "") {
		t.Fatal("same-origin HTTPS request behind Cloud Run proxy was rejected")
	}
	req.Header.Set("Origin", "https://attacker.invalid")
	if requestOriginAllowed(req, "") {
		t.Fatal("untrusted cross-origin request was accepted")
	}
	req.Header.Del("Origin")
	if requestOriginAllowed(req, "") {
		t.Fatal("browser WebSocket without an Origin was accepted")
	}
}

func TestUntrustedForwardedForDoesNotCreateRateLimitBuckets(t *testing.T) {
	first := httptest.NewRequest(http.MethodGet, "https://example.run.app/", nil)
	second := httptest.NewRequest(http.MethodGet, "https://example.run.app/", nil)
	first.Header.Set("X-Forwarded-For", "198.51.100.1")
	second.Header.Set("X-Forwarded-For", "203.0.113.9, 192.0.2.5")
	l := &requestLimiter{}
	h := &hub{}
	if !h.requestAllowed(l, first, time.Now()) || !h.requestAllowed(l, second, time.Now()) || len(l.entries) != 1 {
		t.Fatal("caller-controlled forwarding header changed the unauthenticated rate bucket")
	}
}

func TestAlphaInvitesAreDistinctAndMapToExactlyTwoSlots(t *testing.T) {
	t.Setenv("APP_ENV", "production")
	codeA := "alpha-participant-a-secret-code-2026-0001"
	codeB := "alpha-participant-b-secret-code-2026-0002"
	t.Setenv("NULLCITY_ALPHA_INVITE_A", codeA)
	t.Setenv("NULLCITY_ALPHA_INVITE_B", codeB)
	if !alphaInvitesConfigured() || alphaInviteSlot(codeA) != 1 || alphaInviteSlot(codeB) != 2 || alphaInviteSlot("wrong-code") != 0 {
		t.Fatal("alpha invite slot validation failed")
	}
	t.Setenv("NULLCITY_ALPHA_INVITE_B", codeA)
	if alphaInvitesConfigured() {
		t.Fatal("duplicate participant invitations were accepted")
	}
}

func TestProductionDatabaseRequiresVerifiedTLSAndRemoteDNS(t *testing.T) {
	valid := "postgres://player:secret@ep-example.us-central1.aws.neon.tech/game?sslmode=verify-full"
	if err := validateProductionDatabaseURL(valid); err != nil {
		t.Fatalf("valid Neon TLS URL rejected: %v", err)
	}
	for _, dsn := range []string{
		"postgres://player:secret@localhost/game?sslmode=verify-full",
		"postgres://player:secret@ep-example.us-central1.aws.neon.tech/game?sslmode=require",
		"postgres://player:secret@ep-example.us-central1.aws.neon.tech/game?sslmode=disable",
	} {
		if err := validateProductionDatabaseURL(dsn); err == nil {
			t.Fatalf("unsafe production URL accepted: %s", strings.Split(dsn, "@")[1])
		}
	}
}

func TestCloudMigrationRequiresTwoPartExplicitTargetAcknowledgement(t *testing.T) {
	const alphaBranchMigrationHost = "ep-alpha-example.us-east-2.aws.neon.tech"
	const dsn = "postgres://player:secret@" + alphaBranchMigrationHost + "/game?sslmode=verify-full"
	original := alphaBranchMigrationHostHash
	alphaBranchMigrationHostHash = hashToken(alphaBranchMigrationHost)
	defer func() { alphaBranchMigrationHostHash = original }()
	if err := validateCloudMigrationTarget(dsn, false, alphaBranchMigrationHost, "game"); err == nil {
		t.Fatal("remote migration accepted without explicit acknowledgement")
	}
	if err := validateCloudMigrationTarget(dsn, true, "ep-production-bad.us-east-2.aws.neon.tech", "game"); err == nil {
		t.Fatal("remote migration accepted a non-alpha Neon host")
	}
	if err := validateCloudMigrationTarget(dsn, true, alphaBranchMigrationHost, "other"); err == nil {
		t.Fatal("remote migration accepted a mismatched database")
	}
	if err := validateCloudMigrationTarget(dsn, true, alphaBranchMigrationHost, "game"); err != nil {
		t.Fatalf("expected target rejected: %v", err)
	}
	pooled := strings.Replace(dsn, "ep-alpha-example", "ep-alpha-example-pooler", 1)
	if err := validateCloudMigrationTarget(pooled, true, alphaBranchMigrationHost, "game"); err == nil {
		t.Fatal("pooled Neon connection accepted for migrations")
	}
	production := "postgres://player:secret@ep-production.us-east-2.aws.neon.tech/game?sslmode=verify-full"
	if err := validateCloudMigrationTarget(production, true, "ep-production.us-east-2.aws.neon.tech", "game"); err == nil {
		t.Fatal("production endpoint must be outside the migration allowlist")
	}
}

func TestAuthAndRoomIsolation(t *testing.T) {
	raw := os.Getenv("TEST_DATABASE_URL")
	if raw == "" {
		t.Skip("set TEST_DATABASE_URL to a disposable local PostgreSQL database")
	}
	u, e := url.Parse(raw)
	if e != nil || !(u.Hostname() == "localhost" || u.Hostname() == "127.0.0.1" || u.Hostname() == "::1") {
		t.Fatal("integration tests require loopback PostgreSQL")
	}
	if !strings.Contains(u.Path, "test") {
		t.Fatal("integration database name must include test")
	}
	db, e := sql.Open("pgx", raw)
	if e != nil {
		t.Fatal(e)
	}
	defer db.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if e = db.PingContext(ctx); e != nil {
		t.Fatal(e)
	}
	if e = migrate(ctx, db); e != nil {
		t.Fatal(e)
	}
	h := &hub{rooms: map[string]map[*websocket.Conn]string{}, db: db}
	server := httptest.NewServer(h.routes())
	defer server.Close()
	var initialChecksum string
	if e := db.QueryRow(`SELECT checksum FROM schema_migrations WHERE version='001_game'`).Scan(&initialChecksum); e != nil || len(initialChecksum) != 64 {
		t.Fatalf("migration checksum was not recorded: length=%d err=%v", len(initialChecksum), e)
	}
	create := func(name string) (string, string, string) {
		payload, _ := json.Marshal(map[string]string{"name": name})
		res, e := http.Post(server.URL+"/api/users", "application/json", bytes.NewReader(payload))
		if e != nil {
			t.Fatal(e)
		}
		defer res.Body.Close()
		if res.StatusCode != 201 {
			t.Fatalf("signup status %d", res.StatusCode)
		}
		var out struct {
			ID           string `json:"id"`
			Session      string `json:"sessionToken"`
			RecoveryCode string `json:"recoveryCode"`
		}
		if json.NewDecoder(res.Body).Decode(&out) != nil || out.Session == "" || out.ID == "" || len(out.RecoveryCode) != 64 {
			t.Fatal("missing server-issued identity/session/recovery code")
		}
		return out.ID, out.Session, out.RecoveryCode
	}
	p1, s1, recovery1 := create("secure-one")
	p2, s2, _ := create("secure-two")
	p3, s3, _ := create("secure-three")
	req := func(method, path, token string, body any) *http.Response {
		var b bytes.Buffer
		if body != nil {
			_ = json.NewEncoder(&b).Encode(body)
		}
		r, _ := http.NewRequest(method, server.URL+path, &b)
		if token != "" {
			r.Header.Set("Authorization", "Bearer "+token)
		}
		r.Header.Set("Content-Type", "application/json")
		res, e := http.DefaultClient.Do(r)
		if e != nil {
			t.Fatal(e)
		}
		return res
	}
	if r := req("GET", "/api/story/checkpoint", "", nil); r.StatusCode != http.StatusUnauthorized {
		t.Fatalf("unauthenticated story checkpoint status %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("GET", "/api/story/checkpoint?player="+p2, s1, nil); r.StatusCode != http.StatusOK {
		t.Fatalf("initial story checkpoint status %d", r.StatusCode)
	} else {
		var got map[string]string
		_ = json.NewDecoder(r.Body).Decode(&got)
		r.Body.Close()
		if got["checkpoint"] != "wake" {
			t.Fatalf("initial checkpoint = %q, want wake", got["checkpoint"])
		}
	}
	if r := req("PUT", "/api/story/checkpoint", s1, map[string]string{"checkpoint": "generator"}); r.StatusCode != http.StatusOK {
		t.Fatalf("save own story checkpoint status %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("GET", "/api/story/checkpoint", s1, nil); r.StatusCode != http.StatusOK {
		t.Fatalf("reload own story checkpoint status %d", r.StatusCode)
	} else {
		var got map[string]string
		_ = json.NewDecoder(r.Body).Decode(&got)
		r.Body.Close()
		if got["checkpoint"] != "generator" {
			t.Fatalf("stored checkpoint = %q, want generator", got["checkpoint"])
		}
	}
	if r := req("GET", "/api/story/checkpoint?player="+p1, s2, nil); r.StatusCode != http.StatusOK {
		t.Fatalf("second player's story checkpoint status %d", r.StatusCode)
	} else {
		var got map[string]string
		_ = json.NewDecoder(r.Body).Decode(&got)
		r.Body.Close()
		if got["checkpoint"] != "wake" {
			t.Fatalf("second player saw another player's checkpoint %q", got["checkpoint"])
		}
	}
	if r := req("PUT", "/api/story/checkpoint", s1, map[string]string{"checkpoint": "completed-all-levels"}); r.StatusCode != http.StatusBadRequest {
		t.Fatalf("unknown story checkpoint status %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	saves := func(method, token string, in any, want int) (int, *gameSave) {
		t.Helper()
		r := req(method, "/api/save", token, in)
		defer r.Body.Close()
		if r.StatusCode != want {
			t.Fatalf("%s /api/save = %d, want %d", method, r.StatusCode, want)
		}
		var out struct {
			Rev  int       `json:"rev"`
			Save *gameSave `json:"save"`
		}
		_ = json.NewDecoder(r.Body).Decode(&out)
		return out.Rev, out.Save
	}
	put := func(base int, story string) map[string]any {
		return map[string]any{"base": base, "save": map[string]any{"story": story, "place": "cafe", "done": []string{"datavault-1"}, "quests": map[string]any{"sesion": map[string]any{"opened": []int{1, 3}, "step": 2}}}}
	}
	saves("GET", "", nil, 401)
	if rev, save := saves("GET", s1, nil, 200); rev != 0 || save != nil {
		t.Fatalf("new account save = %d %+v", rev, save)
	}
	if rev, _ := saves("PUT", s1, put(0, "nova"), 200); rev != 1 {
		t.Fatalf("first rev = %d", rev)
	}
	// Otro equipo con una versión vieja no pisa: recibe la actual.
	if rev, save := saves("PUT", s1, put(0, "wake"), 409); rev != 1 || save == nil || save.Story != "nova" || save.Quests["sesion"].Step != 2 {
		t.Fatalf("conflict = %d %+v", rev, save)
	}
	withReview := put(1, "done")
	withReview["save"].(map[string]any)["review"] = map[string]any{"1-1": []int{2, 29000000, 1}}
	if rev, _ := saves("PUT", s1, withReview, 200); rev != 2 {
		t.Fatalf("second rev = %d", rev)
	}
	// Una página abierta desde antes no conoce el repaso: al guardar no debe borrarlo.
	if rev, _ := saves("PUT", s1, put(2, "done"), 200); rev != 3 {
		t.Fatalf("third rev = %d", rev)
	}
	if _, save := saves("GET", s1, nil, 200); save == nil || save.Review["1-1"] != [3]int{2, 29000000, 1} || save.Quests["sesion"].Step != 2 {
		t.Fatalf("an older page erased the review: %+v", save)
	}
	withReview["base"], withReview["save"].(map[string]any)["review"] = 3, map[string]any{"9-9": []int{0, 0, 0}}
	saves("PUT", s1, withReview, 400)
	if rev, save := saves("GET", s2, nil, 200); rev != 0 || save != nil {
		t.Fatalf("second player saw another player's save: %d %+v", rev, save)
	}
	saves("PUT", s1, put(3, "Nova; DROP"), 400)
	saves("PUT", s1, map[string]any{"base": 2, "save": map[string]any{"story": "done", "place": "home"}}, 400)
	saves("PUT", s1, map[string]any{"base": 2, "player": p2, "save": map[string]any{}}, 400)
	if r := req("GET", "/api/session", "", nil); r.StatusCode != 401 {
		t.Fatalf("unauth profile status %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("POST", "/api/progress?player="+p2, s1, map[string]any{"district": 1, "level": 1, "completed": true}); r.StatusCode != http.StatusMethodNotAllowed {
		t.Fatalf("client forged educational progress: status %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("GET", "/api/progress?player="+p1, s1, nil); r.StatusCode != 200 {
		t.Fatalf("progress get status %d", r.StatusCode)
	} else {
		var got []any
		_ = json.NewDecoder(r.Body).Decode(&got)
		r.Body.Close()
		if len(got) != 0 {
			t.Fatal("forged completion was persisted")
		}
	}
	if r := req("GET", "/api/progress?player="+p1, s2, nil); r.StatusCode != 200 {
		t.Fatalf("progress get status %d", r.StatusCode)
	} else {
		var got []any
		_ = json.NewDecoder(r.Body).Decode(&got)
		r.Body.Close()
		if len(got) != 0 {
			t.Fatal("player B read player A progress")
		}
	}
	created := req("POST", "/api/rooms", s1, nil)
	if created.StatusCode != 201 {
		t.Fatalf("create room status %d", created.StatusCode)
	}
	var room struct {
		ID    string `json:"room"`
		Token string `json:"token"`
	}
	_ = json.NewDecoder(created.Body).Decode(&room)
	created.Body.Close()
	if r := req("POST", "/api/rooms/join", s2, map[string]string{"room": room.ID, "token": room.Token}); r.StatusCode != 200 {
		t.Fatalf("invited join status %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("POST", "/api/rooms/join", s1, map[string]string{"room": room.ID, "token": room.Token}); r.StatusCode != 200 {
		t.Fatalf("existing member could not restore the room on another device: %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("GET", "/api/notebook", "", nil); r.StatusCode != http.StatusUnauthorized {
		t.Fatalf("unauthenticated notebook status %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	privateNote := map[string]any{"category": "code", "title": "Private Java note", "tags": []string{"variables"}, "concept": "variables", "district": 1, "level": 2, "language": "java", "body": "int charge = 5;", "reviewOn": "", "visibility": "private", "room": ""}
	createdNote := req("POST", "/api/notebook", s1, privateNote)
	if createdNote.StatusCode != http.StatusCreated {
		t.Fatalf("private note create status %d", createdNote.StatusCode)
	}
	var privateID struct {
		ID int64 `json:"id"`
	}
	_ = json.NewDecoder(createdNote.Body).Decode(&privateID)
	createdNote.Body.Close()
	if privateID.ID == 0 {
		t.Fatal("private notebook id missing")
	}
	if r := req("GET", "/api/notebook?room="+room.ID, s2, nil); r.StatusCode != 200 {
		body, _ := io.ReadAll(r.Body)
		r.Body.Close()
		t.Fatalf("partner notebook list status %d: %s", r.StatusCode, body)
	} else {
		var entries []notebookEntry
		_ = json.NewDecoder(r.Body).Decode(&entries)
		r.Body.Close()
		for _, entry := range entries {
			if entry.ID == privateID.ID {
				t.Fatal("partner could read a private note")
			}
		}
	}
	sharedNote := map[string]any{"category": "note", "title": "Shared study plan", "tags": []string{"pair"}, "concept": "sequence", "district": 1, "level": 1, "language": "text", "body": "We will alternate roles.", "reviewOn": "", "visibility": "shared", "room": room.ID}
	createdShared := req("POST", "/api/notebook", s1, sharedNote)
	if createdShared.StatusCode != http.StatusCreated {
		t.Fatalf("shared note create status %d", createdShared.StatusCode)
	}
	var sharedID struct {
		ID int64 `json:"id"`
	}
	_ = json.NewDecoder(createdShared.Body).Decode(&sharedID)
	createdShared.Body.Close()
	if r := req("GET", "/api/notebook?room="+room.ID, s2, nil); r.StatusCode != 200 {
		body, _ := io.ReadAll(r.Body)
		r.Body.Close()
		t.Fatalf("shared notebook list status %d: %s", r.StatusCode, body)
	} else {
		var entries []notebookEntry
		_ = json.NewDecoder(r.Body).Decode(&entries)
		r.Body.Close()
		found := false
		for _, entry := range entries {
			if entry.ID == sharedID.ID && entry.OwnerID == p1 && entry.Shared {
				found = true
			}
		}
		if !found {
			t.Fatal("partner did not receive the explicitly shared note")
		}
	}
	if r := req("GET", "/api/notebook?room="+room.ID, s3, nil); r.StatusCode != http.StatusForbidden {
		r.Body.Close()
		t.Fatalf("unrelated user entered shared notebook: %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("PUT", fmt.Sprintf("/api/notebook/%d", privateID.ID), s2, privateNote); r.StatusCode != http.StatusNotFound {
		r.Body.Close()
		t.Fatalf("partner modified a private note: %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("PUT", fmt.Sprintf("/api/notebook/%d", sharedID.ID), s2, sharedNote); r.StatusCode != http.StatusNotFound {
		r.Body.Close()
		t.Fatalf("partner modified another player's shared note: %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("POST", "/api/notebook", s1, map[string]any{"category": "note", "title": "<script>alert(1)</script>", "tags": []string{}, "concept": "", "district": 1, "level": 1, "language": "text", "body": strings.Repeat("x", 6001), "reviewOn": "", "visibility": "private", "room": ""}); r.StatusCode != http.StatusBadRequest {
		r.Body.Close()
		t.Fatalf("oversized notebook body accepted: %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("GET", "/api/workspace/tasks", "", nil); r.StatusCode != http.StatusUnauthorized {
		r.Body.Close()
		t.Fatalf("unauthenticated workspace status %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	workspacePayload := map[string]any{"title": "Preparar la revisión", "details": "Leer el cambio y anotar una pregunta.", "status": "todo", "priority": "normal", "dueOn": "", "visibility": "shared", "room": room.ID}
	createdTask := req("POST", "/api/workspace/tasks", s1, workspacePayload)
	if createdTask.StatusCode != http.StatusCreated {
		body, _ := io.ReadAll(createdTask.Body)
		createdTask.Body.Close()
		t.Fatalf("shared workspace task create status %d: %s", createdTask.StatusCode, body)
	}
	var taskID struct {
		ID int64 `json:"id"`
	}
	_ = json.NewDecoder(createdTask.Body).Decode(&taskID)
	createdTask.Body.Close()
	if taskID.ID == 0 {
		t.Fatal("workspace task id missing")
	}
	if r := req("GET", "/api/workspace/tasks?room="+room.ID, s2, nil); r.StatusCode != http.StatusOK {
		t.Fatalf("partner workspace read status %d", r.StatusCode)
	} else {
		var tasks []workspaceTask
		_ = json.NewDecoder(r.Body).Decode(&tasks)
		r.Body.Close()
		found := false
		for _, task := range tasks {
			if task.ID == taskID.ID && task.Visibility == "shared" && !task.CanEdit {
				found = true
			}
		}
		if !found {
			t.Fatal("partner did not receive a read-only shared task")
		}
	}
	if r := req("GET", "/api/workspace/tasks?room="+room.ID, s3, nil); r.StatusCode != http.StatusForbidden {
		r.Body.Close()
		t.Fatalf("unrelated player read workspace tasks: %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("PUT", fmt.Sprintf("/api/workspace/tasks/%d", taskID.ID), s2, workspacePayload); r.StatusCode != http.StatusNotFound {
		r.Body.Close()
		t.Fatalf("partner modified another player's workspace task: %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	invalidTask := map[string]any{"title": "Bad status", "details": "", "status": "blocked", "priority": "normal", "visibility": "private"}
	if r := req("POST", "/api/workspace/tasks", s1, invalidTask); r.StatusCode != http.StatusBadRequest {
		r.Body.Close()
		t.Fatalf("invalid workspace task status accepted: %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	updatedTask := map[string]any{"title": "Preparar la revisión", "details": "Leer el diff y anotar una pregunta.", "status": "doing", "priority": "high", "dueOn": "", "visibility": "shared", "room": room.ID}
	if r := req("PUT", fmt.Sprintf("/api/workspace/tasks/%d", taskID.ID), s1, updatedTask); r.StatusCode != http.StatusNoContent {
		r.Body.Close()
		t.Fatalf("task owner could not update own task: %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("DELETE", fmt.Sprintf("/api/workspace/tasks/%d", taskID.ID), s2, nil); r.StatusCode != http.StatusNotFound {
		r.Body.Close()
		t.Fatalf("partner deleted another player's task: %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("DELETE", fmt.Sprintf("/api/workspace/tasks/%d", taskID.ID), s1, nil); r.StatusCode != http.StatusNoContent {
		r.Body.Close()
		t.Fatalf("task owner could not delete own task: %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	defaults := defaultPlayerPreferences()
	if defaults.FPSLimit != 0 {
		t.Fatal("automatic FPS mode must leave Phaser's frame limiter disabled")
	}
	defaults.CameraZoom = 1.25
	defaults.GraphicsQuality = "auto"
	defaults.Renderer = "canvas"
	defaults.InternalRes = .75
	defaults.FPSLimit = 240
	if r := req("PUT", "/api/preferences", s1, defaults); r.StatusCode != http.StatusNoContent {
		r.Body.Close()
		t.Fatalf("preferences update status %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("GET", "/api/preferences?player="+p2, s1, nil); r.StatusCode != http.StatusOK {
		r.Body.Close()
		t.Fatalf("preferences get status %d", r.StatusCode)
	} else {
		var got playerPreferences
		_ = json.NewDecoder(r.Body).Decode(&got)
		r.Body.Close()
		if got.CameraZoom != 1.25 || got.GraphicsQuality != "auto" || got.Renderer != "canvas" || got.InternalRes != .75 || got.FPSLimit != 240 {
			t.Fatal("preferences were not persisted for the authenticated player")
		}
	}
	if r := req("GET", "/api/preferences", s2, nil); r.StatusCode != http.StatusOK {
		r.Body.Close()
		t.Fatalf("second player preferences get status %d", r.StatusCode)
	} else {
		var got playerPreferences
		_ = json.NewDecoder(r.Body).Decode(&got)
		r.Body.Close()
		if got.CameraZoom == 1.25 {
			t.Fatal("preferences leaked between players")
		}
	}
	practice := map[string]any{"district": 1, "level": 2, "activity": "explain", "concept": "variables", "hintsUsed": 1}
	if r := req("POST", "/api/notebook/practice", s1, practice); r.StatusCode != http.StatusCreated {
		r.Body.Close()
		t.Fatalf("practice event status %d", r.StatusCode)
	} else {
		var got map[string]string
		_ = json.NewDecoder(r.Body).Decode(&got)
		r.Body.Close()
		if got["result"] != "not-evaluated" {
			t.Fatal("journal activity was misrepresented as an academic approval")
		}
	}
	// Recreate the HTTP/WebSocket application over the same disposable PostgreSQL
	// database to exercise durable notes/preferences across an app-process restart.
	server.Close()
	h = &hub{rooms: map[string]map[*websocket.Conn]string{}, db: db}
	server = httptest.NewServer(h.routes())
	t.Setenv("NULLCITY_ALLOWED_ORIGINS", server.URL)
	if r := req("GET", "/api/notebook", s1, nil); r.StatusCode != http.StatusOK {
		r.Body.Close()
		t.Fatalf("notebook did not recover after app restart: %d", r.StatusCode)
	} else {
		var entries []notebookEntry
		_ = json.NewDecoder(r.Body).Decode(&entries)
		r.Body.Close()
		found := false
		for _, entry := range entries {
			if entry.ID == privateID.ID && entry.Title == "Private Java note" {
				found = true
			}
		}
		if !found {
			t.Fatal("private note disappeared after app restart")
		}
	}
	if r := req("POST", "/api/rooms/join", s3, map[string]string{"room": room.ID, "token": strings.Repeat("x", 64)}); r.StatusCode != 403 {
		t.Fatalf("unauthorized room access status %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	if r := req("POST", "/api/rooms/join", s3, map[string]string{"room": room.ID, "token": room.Token}); r.StatusCode != 403 {
		t.Fatalf("third player should be rejected, status %d", r.StatusCode)
	} else {
		r.Body.Close()
	}
	wsURL := "ws" + strings.TrimPrefix(server.URL, "http") + "/ws"
	dial := func(session, invite string) *websocket.Conn {
		header := http.Header{"Origin": []string{server.URL}}
		c, _, err := websocket.DefaultDialer.Dial(wsURL, header)
		if err != nil {
			t.Fatal(err)
		}
		if err = c.WriteJSON(message{Type: "authenticate", Token: session}); err != nil {
			t.Fatal(err)
		}
		if err = c.WriteJSON(message{Type: "join", Room: room.ID, Token: invite, Character: "goth"}); err != nil {
			t.Fatal(err)
		}
		_ = c.SetReadDeadline(time.Now().Add(time.Second))
		for {
			var m message
			if c.ReadJSON(&m) != nil {
				t.Fatal("WebSocket auth/join failed")
			}
			if m.Type == "joined" {
				return c
			}
			if m.Type == "room-denied" || m.Type == "unauthorized" {
				t.Fatal("valid participant was denied")
			}
		}
	}
	a := dial(s1, room.Token)
	defer a.Close()
	b := dial(s2, room.Token)
	defer b.Close()
	if err := a.WriteJSON(message{Type: "ping", SentAt: 123.5}); err != nil {
		t.Fatal(err)
	}
	var pong message
	gotPong := false
	for i := 0; i < 6; i++ {
		_ = a.SetReadDeadline(time.Now().Add(time.Second))
		if a.ReadJSON(&pong) != nil {
			break
		}
		if pong.Type == "pong" {
			gotPong = true
			break
		}
	}
	if !gotPong || pong.SentAt != 123.5 {
		t.Fatalf("latency ping was not echoed privately: %+v", pong)
	}
	_ = a.WriteJSON(message{Type: "move", PlayerID: p3, X: 222, Y: 333})
	var received message
	found := false
	for i := 0; i < 8; i++ {
		_ = b.SetReadDeadline(time.Now().Add(time.Second))
		if b.ReadJSON(&received) != nil {
			break
		}
		if received.Type == "move" {
			found = true
			break
		}
	}
	if !found || received.PlayerID != p1 {
		t.Fatalf("identity spoof accepted or movement missing: %+v", received)
	}
	// A second device for the same authenticated identity takes over its one slot.
	a2 := dial(s1, room.Token)
	defer a2.Close()
	h.mu.Lock()
	activeP1 := 0
	for _, id := range h.rooms[room.ID] {
		if id == p1 {
			activeP1++
		}
	}
	activeSlots := len(h.rooms[room.ID])
	h.mu.Unlock()
	if activeP1 != 1 || activeSlots != 2 {
		t.Fatalf("device handoff duplicated a room identity: player slots=%d total=%d", activeP1, activeSlots)
	}
	closeCode := 0
	_ = a.SetReadDeadline(time.Now().Add(time.Second))
	for i := 0; i < 8; i++ {
		if _, _, err := a.ReadMessage(); err != nil {
			if ce, ok := err.(*websocket.CloseError); ok {
				closeCode = ce.Code
			}
			break
		}
	}
	if closeCode != 4001 {
		t.Fatalf("old device was not explicitly handed off (close code %d)", closeCode)
	}
	_ = a2.WriteJSON(message{Type: "action", Action: "activate-relay", Coins: 999})
	_ = b.WriteJSON(message{Type: "action", Action: "activate-relay", Coins: 999})
	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		var c1, c2 int
		if db.QueryRow(`SELECT coins FROM player_wallets WHERE player_id=$1`, p1).Scan(&c1) == nil && db.QueryRow(`SELECT coins FROM player_wallets WHERE player_id=$1`, p2).Scan(&c2) == nil && c1 == 20 && c2 == 20 {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	for _, player := range []string{p1, p2} {
		var coins int
		if err := db.QueryRow(`SELECT coins FROM player_wallets WHERE player_id=$1`, player).Scan(&coins); err != nil || coins != 20 {
			t.Fatalf("client-supplied coin amount was not ignored for %s: coins=%d err=%v", player, coins, err)
		}
	}
	_ = a2.WriteJSON(message{Type: "action", Action: "activate-relay", Coins: 1000000})
	_ = b.WriteJSON(message{Type: "action", Action: "activate-relay", Coins: 1000000})
	time.Sleep(30 * time.Millisecond)
	for _, player := range []string{p1, p2} {
		var coins int
		if err := db.QueryRow(`SELECT coins FROM player_wallets WHERE player_id=$1`, player).Scan(&coins); err != nil || coins != 20 {
			t.Fatalf("repeated relay action minted extra coins for %s: coins=%d err=%v", player, coins, err)
		}
	}
	forged, _, err := websocket.DefaultDialer.Dial(wsURL, http.Header{"Origin": []string{server.URL}})
	if err != nil {
		t.Fatal(err)
	}
	defer forged.Close()
	_ = forged.WriteJSON(message{Type: "authenticate", Token: s3})
	_ = forged.WriteJSON(message{Type: "join", Room: room.ID, Token: room.Token, Character: "goth"})
	_ = forged.SetReadDeadline(time.Now().Add(time.Second))
	var denied message
	if forged.ReadJSON(&denied) == nil && denied.Type != "room-denied" {
		t.Fatalf("outsider entered room: %+v", denied)
	}
	if err := b.WriteMessage(websocket.TextMessage, bytes.Repeat([]byte("x"), 4097)); err != nil {
		t.Logf("el servidor cortó antes de terminar el envío: %v", err)
	}
	_ = b.SetReadDeadline(time.Now().Add(2 * time.Second))
	closedForSize := false
	for attempts := 0; attempts < 8; attempts++ {
		if _, _, err := b.ReadMessage(); err != nil {
			closedForSize = true
			break
		}
	}
	if !closedForSize {
		t.Fatal("WebSocket did not close after oversized frame")
	}
	recovered := req("POST", "/api/recovery", "", map[string]string{"recoveryCode": recovery1})
	if recovered.StatusCode != http.StatusOK {
		t.Fatalf("one-time recovery failed: status %d", recovered.StatusCode)
	}
	var recoveredSession struct {
		ID           string `json:"id"`
		Session      string `json:"sessionToken"`
		RecoveryCode string `json:"recoveryCode"`
	}
	if json.NewDecoder(recovered.Body).Decode(&recoveredSession) != nil || recoveredSession.ID != p1 || recoveredSession.Session == "" || len(recoveredSession.RecoveryCode) != 64 {
		recovered.Body.Close()
		t.Fatal("recovery did not return the same identity with rotated credentials")
	}
	recovered.Body.Close()
	_ = a.SetReadDeadline(time.Now().Add(2 * time.Second))
	closedForRecovery := false
	for attempts := 0; attempts < 100; attempts++ {
		if _, _, err := a.ReadMessage(); err != nil {
			closedForRecovery = true
			break
		}
	}
	if !closedForRecovery {
		t.Fatal("account recovery did not revoke the active WebSocket")
	}
	if r := req("GET", "/api/session", s1, nil); r.StatusCode != http.StatusUnauthorized {
		r.Body.Close()
		t.Fatal("recovery did not revoke prior sessions")
	} else {
		r.Body.Close()
	}
	if r := req("POST", "/api/recovery", "", map[string]string{"recoveryCode": recovery1}); r.StatusCode != http.StatusUnauthorized {
		r.Body.Close()
		t.Fatal("one-time recovery code was reusable")
	} else {
		r.Body.Close()
	}
	if r := req("GET", "/api/session", recoveredSession.Session, nil); r.StatusCode != http.StatusOK {
		r.Body.Close()
		t.Fatal("rotated recovery session was not authenticated")
	} else {
		r.Body.Close()
	}
	t.Setenv("APP_ENV", "production")
	inviteA := "alpha-participant-a-secret-code-2026-0001"
	inviteB := "alpha-participant-b-secret-code-2026-0002"
	t.Setenv("NULLCITY_ALPHA_INVITE_A", inviteA)
	t.Setenv("NULLCITY_ALPHA_INVITE_B", inviteB)
	register := func(name, code string) int {
		res := req("POST", "/api/users", "", map[string]string{"name": name, "signupCode": code})
		defer res.Body.Close()
		return res.StatusCode
	}
	revokedCode := "alpha-revoked-test-secret-code-2026-0003"
	if _, err := db.Exec(`INSERT INTO revoked_alpha_invites(code_hash) VALUES($1) ON CONFLICT DO NOTHING`, hashToken(revokedCode)); err != nil {
		t.Fatal(err)
	}
	if register("revoked", revokedCode) != http.StatusForbidden {
		t.Fatal("revoked invitation was accepted")
	}
	newRoomResponse := req("POST", "/api/rooms", s3, nil)
	if newRoomResponse.StatusCode != http.StatusCreated {
		newRoomResponse.Body.Close()
		t.Fatal("could not create a room for invited registration")
	}
	var newRoom struct {
		Room  string `json:"room"`
		Token string `json:"token"`
	}
	if json.NewDecoder(newRoomResponse.Body).Decode(&newRoom) != nil {
		newRoomResponse.Body.Close()
		t.Fatal("could not read room invite")
	}
	newRoomResponse.Body.Close()
	badClaim := req("POST", "/api/users", "", map[string]string{"name": "bad-invite", "room": newRoom.Room, "inviteToken": strings.Repeat("a", 64)})
	if badClaim.StatusCode != http.StatusForbidden {
		badClaim.Body.Close()
		t.Fatal("invalid room invite created an alpha account")
	}
	badClaim.Body.Close()
	claim := req("POST", "/api/users", "", map[string]string{"name": "invited-partner", "room": newRoom.Room, "inviteToken": newRoom.Token})
	if claim.StatusCode != http.StatusCreated {
		body, _ := io.ReadAll(claim.Body)
		claim.Body.Close()
		t.Fatalf("private room invitation signup status %d: %s", claim.StatusCode, body)
	}
	var claimed struct {
		ID      string `json:"id"`
		Session string `json:"sessionToken"`
		Room    string `json:"room"`
		Role    string `json:"roleSlot"`
	}
	if json.NewDecoder(claim.Body).Decode(&claimed) != nil || claimed.ID == "" || claimed.Session == "" || claimed.Room != newRoom.Room || claimed.Role != "guest" {
		claim.Body.Close()
		t.Fatal("private invite did not return the authenticated guest session")
	}
	claim.Body.Close()
	var roomMembers, assignedSlot int
	if db.QueryRow(`SELECT count(*) FROM room_members WHERE room_id=$1`, newRoom.Room).Scan(&roomMembers) != nil || roomMembers != 2 {
		t.Fatalf("invite claim room member count = %d, want 2", roomMembers)
	}
	if db.QueryRow(`SELECT alpha_slot FROM app_users WHERE id=$1`, claimed.ID).Scan(&assignedSlot) != nil || assignedSlot != 1 {
		t.Fatalf("private invite alpha slot = %d, want first free slot", assignedSlot)
	}
	joinedAgain := req("POST", "/api/rooms/join", claimed.Session, map[string]string{"room": newRoom.Room, "token": newRoom.Token})
	if joinedAgain.StatusCode != http.StatusOK {
		joinedAgain.Body.Close()
		t.Fatal("newly registered invited partner could not resume their room slot")
	}
	joinedAgain.Body.Close()
	repeatClaim := req("POST", "/api/users", "", map[string]string{"name": "third-person", "room": newRoom.Room, "inviteToken": newRoom.Token})
	if repeatClaim.StatusCode != http.StatusForbidden {
		repeatClaim.Body.Close()
		t.Fatal("used room invitation created a third alpha identity")
	}
	repeatClaim.Body.Close()
	if register("authorized-a", inviteA) != http.StatusForbidden || register("authorized-b", inviteB) != http.StatusCreated {
		t.Fatal("room claim did not consume only the available alpha slot")
	}
	if register("extra-a", inviteA) != http.StatusForbidden || register("extra-b", inviteB) != http.StatusForbidden || register("outsider", strings.Repeat("x", 48)) != http.StatusForbidden {
		t.Fatal("used or unauthorized alpha invitation created an account")
	}
	if _, err := db.Exec(`UPDATE schema_migrations SET checksum='tampered-test-checksum' WHERE version='001_game'`); err != nil {
		t.Fatal(err)
	}
	if err := migrate(ctx, db); err == nil || !strings.Contains(err.Error(), "checksum mismatch") {
		t.Fatal("edited migration history was not rejected")
	}
	if _, err := db.Exec(`UPDATE schema_migrations SET checksum=$1 WHERE version='001_game'`, initialChecksum); err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(`INSERT INTO schema_migrations(version,checksum) VALUES('099_removed_test','deadbeef')`); err != nil {
		t.Fatal(err)
	}
	if err := migrate(ctx, db); err == nil || !strings.Contains(err.Error(), "unknown migration version") {
		t.Fatal("database history with a missing migration file was not rejected")
	}
	if _, err := db.Exec(`DELETE FROM schema_migrations WHERE version='099_removed_test'`); err != nil {
		t.Fatal(err)
	}
}

func TestRequestLimiterCapsAndBoundsEntries(t *testing.T) {
	l := &requestLimiter{entries: map[string]rateEntry{}}
	now := time.Now()
	for i := 0; i < 120; i++ {
		if !l.allowAt("player:a", now) {
			t.Fatalf("request %d was rejected early", i+1)
		}
	}
	if l.allowAt("player:a", now) {
		t.Fatal("request above limit was accepted")
	}
	if !l.allowAt("player:b", now) {
		t.Fatal("independent authenticated player was blocked")
	}
	for i := 0; i < 4096; i++ {
		l.allowAt(fmt.Sprintf("k%d", i), now)
	}
	if len(l.entries) > 4096 || l.allowAt("overflow", now) {
		t.Fatal("limiter exceeded bounded entry capacity")
	}
	if !l.allowAt("fresh", now.Add(time.Minute)) || len(l.entries) != 1 {
		t.Fatal("expired rate limiter entries were not pruned")
	}
}

func TestVaultActionPayloadsAreBoundedText(t *testing.T) {
	long := strings.Repeat("a", 801)
	cases := []struct {
		action, data string
		valid        bool
	}{
		{"vault-query", "SELECT name FROM products", true},
		{"vault-query", "", false},
		{"vault-query", long, false},
		{"vault-query", "SELECT 1\x00", false},
		{"vault-other", "SELECT 1", false},
	}
	for _, tc := range cases {
		if got := validVaultData(tc.action, tc.data); got != tc.valid {
			t.Errorf("validVaultData(%q,%q)=%t want %t", tc.action, tc.data, got, tc.valid)
		}
	}
}

func TestDuoStateIsStrictlyBounded(t *testing.T) {
	for data, want := range map[string]bool{"0.0.0.0": true, "123456.4.5.1": true, "": false, "1234567.0.0.0": false, "1.5.0.0": false, "1.0.6.0": false, "1.0.0.2": false, "1.0.0.0\n": false, "1.0.0.0.<b>": false} {
		if got := duoStatePattern.MatchString(data); got != want {
			t.Errorf("duo-state %q = %t, want %t", data, got, want)
		}
	}
}

func TestRateLimitResponseIsReadableByAllowedOrigin(t *testing.T) {
	const origin = "http://127.0.0.1:5173"
	t.Setenv("NULLCITY_ALLOWED_ORIGINS", origin)
	routes := (&hub{}).routes()
	var last *httptest.ResponseRecorder
	for i := 0; i < 121; i++ {
		last = httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/api/session", nil)
		req.Header.Set("Origin", origin)
		routes.ServeHTTP(last, req)
	}
	if last.Code != http.StatusTooManyRequests {
		t.Fatalf("request 121 = %d, want 429", last.Code)
	}
	if got := last.Header().Get("Access-Control-Allow-Origin"); got != origin {
		t.Fatalf("429 without CORS header: %q", got)
	}
}

func TestPreflightDoesNotSpendRateLimit(t *testing.T) {
	const origin = "https://null-city-tau.vercel.app"
	t.Setenv("NULLCITY_ALLOWED_ORIGINS", origin)
	routes := (&hub{}).routes()
	send := func(method, from string) *httptest.ResponseRecorder {
		w := httptest.NewRecorder()
		req := httptest.NewRequest(method, "/api/session", nil)
		req.Header.Set("Origin", from)
		routes.ServeHTTP(w, req)
		return w
	}
	// Más que el cupo anónimo (120) y que el global (600).
	for i := 0; i < 700; i++ {
		w := send(http.MethodOptions, origin)
		if w.Code != http.StatusNoContent || w.Header().Get("Access-Control-Allow-Origin") != origin || !strings.Contains(w.Header().Get("Access-Control-Allow-Headers"), "Authorization") {
			t.Fatalf("preflight %d = %d %v", i+1, w.Code, w.Header())
		}
	}
	if got := send(http.MethodOptions, "https://otro.example").Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Fatalf("foreign origin allowed: %q", got)
	}
	// El cupo sigue entero y se sigue aplicando a lo demás.
	for i := 0; i < 120; i++ {
		if w := send(http.MethodGet, origin); w.Code != http.StatusUnauthorized {
			t.Fatalf("GET %d = %d, want 401", i+1, w.Code)
		}
	}
	if w := send(http.MethodGet, origin); w.Code != http.StatusTooManyRequests {
		t.Fatalf("GET 121 = %d, want 429", w.Code)
	}
}

func TestMovePlaceIsAllowlisted(t *testing.T) {
	for _, place := range []string{"", "home", "city", "cafe", "roof", "balcony"} {
		if !validPlace(place) {
			t.Errorf("validPlace(%q) = false", place)
		}
	}
	for _, place := range []string{"HOME", "sotano", "<b>"} {
		if validPlace(place) {
			t.Errorf("validPlace(%q) = true", place)
		}
	}
}
