package server

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func newTestServer(accessTTL time.Duration) http.Handler {
	return New(Config{JWTSecret: "test-secret", WebOrigin: "*", AccessTTL: accessTTL, RefreshTTL: time.Hour})
}

func do(t *testing.T, h http.Handler, method, path, token string, body any) *httptest.ResponseRecorder {
	t.Helper()
	var buf bytes.Buffer
	if body != nil {
		_ = json.NewEncoder(&buf).Encode(body)
	}
	req := httptest.NewRequest(method, path, &buf)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

type session struct {
	Data struct {
		AccessToken  string   `json:"accessToken"`
		RefreshToken string   `json:"refreshToken"`
		Permissions  []string `json:"permissions"`
	} `json:"data"`
}

func login(t *testing.T, h http.Handler, email string) session {
	t.Helper()
	rec := do(t, h, "POST", "/api/v1/auth/login", "", map[string]string{"email": email, "password": "Password123!"})
	if rec.Code != 200 {
		t.Fatalf("login %s: %d %s", email, rec.Code, rec.Body)
	}
	var s session
	_ = json.Unmarshal(rec.Body.Bytes(), &s)
	return s
}

func errCode(rec *httptest.ResponseRecorder) string {
	var e struct{ Error struct{ Code string } }
	_ = json.Unmarshal(rec.Body.Bytes(), &e)
	return e.Error.Code
}

func TestLogin(t *testing.T) {
	h := newTestServer(time.Minute)

	if rec := do(t, h, "POST", "/api/v1/auth/login", "", map[string]string{"email": "admin@nexus.dev", "password": "nope"}); rec.Code != 401 || errCode(rec) != "INVALID_CREDENTIALS" {
		t.Errorf("wrong password: %d %s", rec.Code, rec.Body)
	}
	if rec := do(t, h, "POST", "/api/v1/auth/login", "", map[string]string{"email": "ghost@nexus.dev", "password": "x"}); rec.Code != 401 {
		t.Errorf("unknown user should be 401, got %d", rec.Code)
	}
	if rec := do(t, h, "POST", "/api/v1/auth/login", "", map[string]string{"email": "bad", "password": ""}); rec.Code != 422 {
		t.Errorf("validation should be 422, got %d", rec.Code)
	}
	if s := login(t, h, "ADMIN@nexus.dev"); s.Data.AccessToken == "" || s.Data.RefreshToken == "" {
		t.Error("expected tokens (email match should be case-insensitive)")
	}
}

func TestRoleEnforcement(t *testing.T) {
	h := newTestServer(time.Minute)

	if rec := do(t, h, "GET", "/api/v1/roles", "", nil); rec.Code != 401 {
		t.Errorf("no token: want 401, got %d", rec.Code)
	}
	if rec := do(t, h, "GET", "/api/v1/roles", "garbage", nil); rec.Code != 401 || errCode(rec) != "TOKEN_INVALID" {
		t.Errorf("bad token: %d %s", rec.Code, rec.Body)
	}
	cases := map[string]int{"admin@nexus.dev": 200, "manager@nexus.dev": 403, "viewer@nexus.dev": 403}
	for email, want := range cases {
		s := login(t, h, email)
		if rec := do(t, h, "GET", "/api/v1/roles", s.Data.AccessToken, nil); rec.Code != want {
			t.Errorf("%s GET /roles: want %d, got %d", email, want, rec.Code)
		}
	}
}

func TestPermissionsPerRole(t *testing.T) {
	h := newTestServer(time.Minute)
	has := func(perms []string, p string) bool {
		for _, x := range perms {
			if x == p {
				return true
			}
		}
		return false
	}
	viewer := login(t, h, "viewer@nexus.dev").Data.Permissions
	manager := login(t, h, "manager@nexus.dev").Data.Permissions
	admin := login(t, h, "admin@nexus.dev").Data.Permissions
	if has(viewer, "users:create") || !has(viewer, "users:read") {
		t.Error("viewer must be read-only")
	}
	if !has(manager, "users:create") || has(manager, "users:delete") || has(manager, "roles:read") {
		t.Error("manager permissions wrong")
	}
	if !has(admin, "users:delete") || !has(admin, "roles:update") {
		t.Error("admin must hold everything")
	}
}

func TestExpiredToken(t *testing.T) {
	h := newTestServer(-time.Second) // tokens are born expired
	s := login(t, h, "admin@nexus.dev")
	rec := do(t, h, "GET", "/api/v1/auth/me", s.Data.AccessToken, nil)
	if rec.Code != 401 || errCode(rec) != "TOKEN_EXPIRED" {
		t.Errorf("want TOKEN_EXPIRED, got %d %s", rec.Code, rec.Body)
	}
}

func TestRefreshRotationAndLogout(t *testing.T) {
	h := newTestServer(time.Minute)
	s := login(t, h, "manager@nexus.dev")

	rec := do(t, h, "POST", "/api/v1/auth/refresh", "", map[string]string{"refreshToken": s.Data.RefreshToken})
	if rec.Code != 200 {
		t.Fatalf("refresh: %d %s", rec.Code, rec.Body)
	}
	var next session
	_ = json.Unmarshal(rec.Body.Bytes(), &next)
	if next.Data.RefreshToken == s.Data.RefreshToken {
		t.Error("refresh token must rotate")
	}
	// Old token is single-use.
	if rec := do(t, h, "POST", "/api/v1/auth/refresh", "", map[string]string{"refreshToken": s.Data.RefreshToken}); rec.Code != 401 {
		t.Errorf("reused refresh token: want 401, got %d", rec.Code)
	}
	// Logout revokes the new one.
	if rec := do(t, h, "POST", "/api/v1/auth/logout", "", map[string]string{"refreshToken": next.Data.RefreshToken}); rec.Code != 204 {
		t.Errorf("logout: %d", rec.Code)
	}
	if rec := do(t, h, "POST", "/api/v1/auth/refresh", "", map[string]string{"refreshToken": next.Data.RefreshToken}); rec.Code != 401 {
		t.Errorf("revoked refresh token: want 401, got %d", rec.Code)
	}
}

func TestUnknownRoute(t *testing.T) {
	if rec := do(t, newTestServer(time.Minute), "GET", "/api/v1/nope", "", nil); rec.Code != 404 {
		t.Errorf("want 404, got %d", rec.Code)
	}
}
