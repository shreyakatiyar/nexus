package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"testing"
	"time"
)

type listResp struct {
	Data []map[string]any `json:"data"`
	Meta struct {
		Page, PageSize, Total, TotalPages int
	} `json:"meta"`
}

type client struct {
	t     *testing.T
	h     http.Handler
	token string
}

func as(t *testing.T, h http.Handler, email string) client {
	return client{t, h, login(t, h, email).Data.AccessToken}
}

func (c client) call(method, path string, body any) *httptest.ResponseRecorder {
	return do(c.t, c.h, method, path, c.token, body)
}

func (c client) list(query string) listResp {
	rec := c.call("GET", "/api/v1/users"+query, nil)
	if rec.Code != 200 {
		c.t.Fatalf("list %s: %d %s", query, rec.Code, rec.Body)
	}
	var l listResp
	_ = json.Unmarshal(rec.Body.Bytes(), &l)
	return l
}

func (c client) create(role string, email string) *httptest.ResponseRecorder {
	return c.call("POST", "/api/v1/users", map[string]string{"name": "Test Person", "email": email, "role": role, "department": "Sales"})
}

func idOf(rec *httptest.ResponseRecorder) string {
	var r struct{ Data struct{ ID string } }
	_ = json.Unmarshal(rec.Body.Bytes(), &r)
	return r.Data.ID
}

func TestUserListPaginationAndTotals(t *testing.T) {
	c := as(t, newTestServer(time.Minute), "viewer@nexus.dev")
	p1 := c.list("?pageSize=25")
	if p1.Meta.Total < 2000 || len(p1.Data) != 25 || p1.Meta.Page != 1 {
		t.Fatalf("unexpected first page: total=%d len=%d", p1.Meta.Total, len(p1.Data))
	}
	if want := (p1.Meta.Total + 24) / 25; p1.Meta.TotalPages != want {
		t.Errorf("totalPages %d, want %d", p1.Meta.TotalPages, want)
	}
	p2 := c.list("?pageSize=25&page=2")
	for _, a := range p1.Data {
		for _, b := range p2.Data {
			if a["id"] == b["id"] {
				t.Fatal("pages must not overlap")
			}
		}
	}
	if last := c.list("?pageSize=25&page=99999"); len(last.Data) != 0 {
		t.Error("page past the end should be empty")
	}
}

func TestUserSortingIsServerSideAndStable(t *testing.T) {
	c := as(t, newTestServer(time.Minute), "viewer@nexus.dev")
	asc := c.list("?sort=name&order=asc&pageSize=100").Data
	names := make([]string, len(asc))
	for i, u := range asc {
		names[i] = u["name"].(string)
	}
	if !slices.IsSorted(names) {
		t.Error("ascending name sort is not sorted")
	}
	desc := c.list("?sort=createdAt&order=desc&pageSize=50").Data
	for i := 1; i < len(desc); i++ {
		if desc[i-1]["createdAt"].(string) < desc[i]["createdAt"].(string) {
			t.Fatal("createdAt desc out of order")
		}
	}
}

func TestUserFiltersCombineAndSearch(t *testing.T) {
	c := as(t, newTestServer(time.Minute), "viewer@nexus.dev")
	all := c.list("").Meta.Total
	admins := c.list("?role=admin").Meta.Total
	if admins == 0 || admins >= all {
		t.Fatalf("role filter ineffective: %d of %d", admins, all)
	}
	both := c.list("?role=admin&status=active&department=Operations")
	for _, u := range both.Data {
		if u["role"] != "admin" || u["status"] != "active" || u["department"] != "Operations" {
			t.Fatalf("filters did not combine: %v", u)
		}
	}
	hit := c.list("?q=AVERY%20ADMIN") // case-insensitive
	if hit.Meta.Total != 1 || hit.Data[0]["email"] != "admin@nexus.dev" {
		t.Errorf("search failed: %+v", hit.Meta)
	}
	if c.list("?q=zzzzzz-no-match").Meta.Total != 0 {
		t.Error("expected no matches")
	}
}

func TestUserListValidation(t *testing.T) {
	c := as(t, newTestServer(time.Minute), "viewer@nexus.dev")
	for _, q := range []string{"?page=0", "?pageSize=1000", "?sort=passwordHash", "?order=sideways", "?role=root", "?status=gone", "?department=Piracy"} {
		if rec := c.call("GET", "/api/v1/users"+q, nil); rec.Code != 422 {
			t.Errorf("%s: want 422, got %d", q, rec.Code)
		}
	}
}

func TestCreateUserRulesAndPermissions(t *testing.T) {
	h := newTestServer(time.Minute)
	admin, manager, viewer := as(t, h, "admin@nexus.dev"), as(t, h, "manager@nexus.dev"), as(t, h, "viewer@nexus.dev")

	if rec := viewer.create("viewer", "v1@x.io"); rec.Code != 403 {
		t.Errorf("viewer create: want 403, got %d", rec.Code)
	}
	if rec := manager.create("viewer", "m1@x.io"); rec.Code != 201 {
		t.Errorf("manager creating a viewer: want 201, got %d %s", rec.Code, rec.Body)
	}
	if rec := manager.create("admin", "m2@x.io"); rec.Code != 403 {
		t.Errorf("manager creating an admin: want 403, got %d", rec.Code)
	}
	if rec := admin.create("manager", "a1@x.io"); rec.Code != 201 {
		t.Errorf("admin create: want 201, got %d", rec.Code)
	}
	if rec := admin.create("viewer", "A1@X.io"); rec.Code != 422 { // duplicate, case-insensitive
		t.Errorf("duplicate email: want 422, got %d", rec.Code)
	}
	if rec := admin.call("POST", "/api/v1/users", map[string]string{"name": "x", "email": "bad"}); rec.Code != 422 {
		t.Errorf("invalid body: want 422, got %d", rec.Code)
	}
}

func TestUpdateAndRoleChangePermissions(t *testing.T) {
	h := newTestServer(time.Minute)
	admin, manager, viewer := as(t, h, "admin@nexus.dev"), as(t, h, "manager@nexus.dev"), as(t, h, "viewer@nexus.dev")
	id := idOf(admin.create("viewer", "edit@x.io"))

	if rec := viewer.call("PATCH", "/api/v1/users/"+id, map[string]string{"name": "Nope Nope"}); rec.Code != 403 {
		t.Errorf("viewer update: %d", rec.Code)
	}
	if rec := manager.call("PATCH", "/api/v1/users/"+id, map[string]string{"name": "Renamed Person"}); rec.Code != 200 {
		t.Errorf("manager rename: %d %s", rec.Code, rec.Body)
	}
	if rec := manager.call("PATCH", "/api/v1/users/"+id, map[string]string{"role": "manager"}); rec.Code != 403 {
		t.Errorf("manager role change: want 403, got %d", rec.Code)
	}
	if rec := admin.call("PATCH", "/api/v1/users/"+id, map[string]string{"role": "manager"}); rec.Code != 200 {
		t.Errorf("admin role change: %d", rec.Code)
	}
	adminID := idOf(admin.create("admin", "boss@x.io"))
	if rec := manager.call("PATCH", "/api/v1/users/"+adminID, map[string]string{"name": "Hack Attempt"}); rec.Code != 403 {
		t.Errorf("manager editing an admin: want 403, got %d", rec.Code)
	}
}

func TestDeleteRules(t *testing.T) {
	h := newTestServer(time.Minute)
	admin, manager := as(t, h, "admin@nexus.dev"), as(t, h, "manager@nexus.dev")
	id := idOf(admin.create("viewer", "del@x.io"))

	if rec := manager.call("DELETE", "/api/v1/users/"+id, nil); rec.Code != 403 {
		t.Errorf("manager delete: want 403, got %d", rec.Code)
	}
	if rec := admin.call("DELETE", "/api/v1/users/u_admin", nil); rec.Code != 403 {
		t.Errorf("deleting yourself/protected: want 403, got %d", rec.Code)
	}
	if rec := admin.call("DELETE", "/api/v1/users/u_viewer", nil); rec.Code != 403 {
		t.Errorf("deleting a protected demo account: want 403, got %d", rec.Code)
	}
	if rec := admin.call("DELETE", "/api/v1/users/"+id, nil); rec.Code != 204 {
		t.Errorf("admin delete: want 204, got %d", rec.Code)
	}
	if rec := admin.call("GET", "/api/v1/users/"+id, nil); rec.Code != 404 {
		t.Errorf("deleted user should 404, got %d", rec.Code)
	}
}

func TestSuspendedUserLosesAccessImmediately(t *testing.T) {
	h := newTestServer(time.Minute)
	admin := as(t, h, "admin@nexus.dev")

	// Generated users share the demo password, so a real, non-protected account can sign in.
	target := admin.list("?role=viewer&status=active&pageSize=1").Data[0]
	email, id := target["email"].(string), target["id"].(string)
	session := as(t, h, email)
	if rec := session.call("GET", "/api/v1/auth/me", nil); rec.Code != 200 {
		t.Fatalf("user should be active before suspension: %d", rec.Code)
	}

	if rec := admin.call("PATCH", "/api/v1/users/"+id, map[string]string{"status": "suspended"}); rec.Code != 200 {
		t.Fatalf("suspend: %d %s", rec.Code, rec.Body)
	}
	if rec := session.call("GET", "/api/v1/auth/me", nil); rec.Code != 401 || errCode(rec) != "ACCOUNT_UNAVAILABLE" {
		t.Errorf("existing token must stop working at once: %d %s", rec.Code, rec.Body)
	}
	rec := do(t, h, "POST", "/api/v1/auth/login", "", map[string]string{"email": email, "password": "Password123!"})
	if rec.Code != 403 || errCode(rec) != "ACCOUNT_SUSPENDED" {
		t.Errorf("suspended user must not sign in: %d %s", rec.Code, rec.Body)
	}
}

func TestProtectedAccountsCannotBeSuspendedOrDemoted(t *testing.T) {
	admin := as(t, newTestServer(time.Minute), "admin@nexus.dev")
	cases := map[string]map[string]string{
		"suspend viewer": {"status": "suspended"},
	}
	for name, body := range cases {
		if rec := admin.call("PATCH", "/api/v1/users/u_viewer", body); rec.Code != 403 {
			t.Errorf("%s: want 403, got %d", name, rec.Code)
		}
	}
	if rec := admin.call("PATCH", "/api/v1/users/u_manager", map[string]string{"role": "viewer"}); rec.Code != 403 {
		t.Errorf("demoting a protected account: want 403, got %d", rec.Code)
	}
	// Harmless edits to a protected account are still allowed.
	if rec := admin.call("PATCH", "/api/v1/users/u_viewer", map[string]string{"department": "Finance"}); rec.Code != 200 {
		t.Errorf("editing a protected account's department: want 200, got %d", rec.Code)
	}
}

func TestBulkActions(t *testing.T) {
	h := newTestServer(time.Minute)
	admin, manager := as(t, h, "admin@nexus.dev"), as(t, h, "manager@nexus.dev")
	a, b := idOf(admin.create("viewer", "b1@x.io")), idOf(admin.create("viewer", "b2@x.io"))

	bulk := func(c client, body map[string]any) (int, map[string]any) {
		rec := c.call("POST", "/api/v1/users/bulk", body)
		var out struct{ Data map[string]any }
		_ = json.Unmarshal(rec.Body.Bytes(), &out)
		return rec.Code, out.Data
	}
	if code, _ := bulk(manager, map[string]any{"action": "delete", "ids": []string{a}}); code != 403 {
		t.Errorf("manager bulk delete: want 403, got %d", code)
	}
	if code, _ := bulk(manager, map[string]any{"action": "set-role", "ids": []string{a}, "role": "manager"}); code != 403 {
		t.Errorf("manager bulk role: want 403, got %d", code)
	}
	if code, d := bulk(manager, map[string]any{"action": "suspend", "ids": []string{a, b}}); code != 200 || d["affected"].(float64) != 2 {
		t.Errorf("manager bulk suspend: %d %v", code, d)
	}
	code, d := bulk(admin, map[string]any{"action": "delete", "ids": []string{a, "u_admin", "u_missing"}})
	if code != 200 || d["affected"].(float64) != 1 || len(d["skipped"].([]any)) != 2 {
		t.Errorf("bulk delete should affect 1 and skip 2: %d %v", code, d)
	}
	if code, _ := bulk(admin, map[string]any{"action": "explode", "ids": []string{b}}); code != 422 {
		t.Errorf("unknown action: want 422, got %d", code)
	}
	if code, _ := bulk(admin, map[string]any{"action": "delete", "ids": []string{}}); code != 422 {
		t.Errorf("empty ids: want 422, got %d", code)
	}
}

func TestTotalUsersMatchAnalytics(t *testing.T) {
	c := as(t, newTestServer(time.Minute), "admin@nexus.dev")
	_, body := get(t, "/api/v1/analytics/user-growth", "admin@nexus.dev")
	want := int(body["data"].(map[string]any)["summary"].(map[string]any)["totalUsers"].(float64))
	if got := c.list("").Meta.Total; got != want {
		t.Errorf("users list total %d != analytics totalUsers %d", got, want)
	}
}
