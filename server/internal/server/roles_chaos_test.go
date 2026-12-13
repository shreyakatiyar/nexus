package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"testing"
	"time"
)

type rolesResp struct {
	Data struct {
		Roles []struct {
			Role        string
			Permissions []string
			UserCount   int
			Locked      bool
		}
		Permissions []map[string]any
	}
}

func getRoles(t *testing.T, c client) rolesResp {
	rec := c.call("GET", "/api/v1/roles", nil)
	if rec.Code != 200 {
		t.Fatalf("roles: %d %s", rec.Code, rec.Body)
	}
	var r rolesResp
	_ = json.Unmarshal(rec.Body.Bytes(), &r)
	return r
}

func TestRolesListIncludesCountsAndCatalog(t *testing.T) {
	r := getRoles(t, as(t, newTestServer(time.Minute), "admin@nexus.dev"))
	if len(r.Data.Roles) != 3 || len(r.Data.Permissions) < 10 {
		t.Fatalf("unexpected payload: %+v", r.Data)
	}
	total := 0
	for _, role := range r.Data.Roles {
		total += role.UserCount
		if role.Locked != (role.Role == "admin") {
			t.Errorf("%s locked=%v", role.Role, role.Locked)
		}
	}
	if total < 2000 {
		t.Errorf("user counts should cover all users, got %d", total)
	}
}

func TestOnlyAdminCanEditRoles(t *testing.T) {
	h := newTestServer(time.Minute)
	for _, email := range []string{"manager@nexus.dev", "viewer@nexus.dev"} {
		rec := as(t, h, email).call("PATCH", "/api/v1/roles/viewer", map[string]any{"permissions": []string{"dashboard:read"}})
		if rec.Code != http.StatusForbidden {
			t.Errorf("%s: got %d, want 403", email, rec.Code)
		}
	}
}

func TestRoleEditTakesEffectImmediatelyAndValidates(t *testing.T) {
	h := newTestServer(time.Minute)
	admin, viewer := as(t, h, "admin@nexus.dev"), as(t, h, "viewer@nexus.dev")

	if viewer.call("GET", "/api/v1/roles", nil).Code != 403 {
		t.Fatal("viewer starts without roles:read")
	}
	rec := admin.call("PATCH", "/api/v1/roles/viewer", map[string]any{"permissions": []string{"dashboard:read", "users:read", "roles:read"}})
	if rec.Code != 200 {
		t.Fatalf("grant: %d %s", rec.Code, rec.Body)
	}
	// Same token, new permission: roles are read from the matrix per request.
	if viewer.call("GET", "/api/v1/roles", nil).Code != 200 {
		t.Error("granted permission should apply without signing in again")
	}
	// Removing analytics:read blocks it right away; baseline permissions are kept.
	if viewer.call("GET", "/api/v1/analytics/revenue", nil).Code != 403 {
		t.Error("removed permission should be denied")
	}
	got := getRoles(t, admin)
	for _, role := range got.Data.Roles {
		if role.Role == "viewer" && (!slices.Contains(role.Permissions, "profile:update") || !slices.Contains(role.Permissions, "notifications:read")) {
			t.Errorf("baseline permissions must stay: %v", role.Permissions)
		}
	}

	cases := []struct {
		name  string
		role  string
		perms []string
		code  int
	}{
		{"unknown permission", "viewer", []string{"nope:read"}, 422},
		{"admin-only permission", "manager", []string{"roles:update", "roles:read"}, 422},
		{"missing dependency", "manager", []string{"users:delete"}, 422},
		{"locked admin", "admin", []string{"dashboard:read"}, 403},
		{"unknown role", "ghost", []string{}, 404},
	}
	for _, tc := range cases {
		if rec := admin.call("PATCH", "/api/v1/roles/"+tc.role, map[string]any{"permissions": tc.perms}); rec.Code != tc.code {
			t.Errorf("%s: got %d, want %d (%s)", tc.name, rec.Code, tc.code, rec.Body)
		}
	}
}

func TestChaosForcedFailureHeader(t *testing.T) {
	h := newTestServer(time.Minute)
	req := httptest.NewRequest("GET", "/api/v1/users", nil)
	req.Header.Set("Authorization", "Bearer "+login(t, h, "viewer@nexus.dev").Data.AccessToken)
	req.Header.Set("X-Nexus-Chaos", "503")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != 503 {
		t.Fatalf("got %d, want 503", rec.Code)
	}
	req.Header.Set("X-Nexus-Chaos", "429")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != 429 || rec.Header().Get("Retry-After") == "" {
		t.Errorf("429 should carry Retry-After, got %d %v", rec.Code, rec.Header())
	}
}

func TestChaosRuntimeConfig(t *testing.T) {
	h := newTestServer(time.Minute)
	admin, manager := as(t, h, "admin@nexus.dev"), as(t, h, "manager@nexus.dev")

	if manager.call("PUT", "/api/v1/dev/chaos", map[string]any{"failureRate": 1}).Code != 403 {
		t.Error("only admins may configure chaos")
	}
	if admin.call("PUT", "/api/v1/dev/chaos", map[string]any{"failureRate": 2}).Code != 422 {
		t.Error("rate above 1 should be rejected")
	}
	if rec := admin.call("PUT", "/api/v1/dev/chaos", map[string]any{"failureRate": 1, "scope": "writes", "status": 500}); rec.Code != 200 {
		t.Fatalf("configure: %d %s", rec.Code, rec.Body)
	}
	// Writes fail, reads pass, and the chaos endpoint itself stays reachable.
	if rec := admin.call("PATCH", "/api/v1/users/u_viewer", map[string]any{"department": "Sales"}); rec.Code != 500 {
		t.Errorf("write should fail, got %d", rec.Code)
	}
	if admin.call("GET", "/api/v1/users", nil).Code != 200 {
		t.Error("reads should pass in writes scope")
	}
	if admin.call("PUT", "/api/v1/dev/chaos", map[string]any{"failureRate": 0}).Code != 200 {
		t.Fatal("chaos endpoint must stay reachable")
	}
	if rec := admin.call("PATCH", "/api/v1/users/u_viewer", map[string]any{"department": "Sales"}); rec.Code != 200 {
		t.Errorf("after turning chaos off: %d %s", rec.Code, rec.Body)
	}
}
