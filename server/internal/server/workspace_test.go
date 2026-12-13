package server

import (
	"encoding/json"
	"testing"
	"time"
)

func decode[T any](t *testing.T, body []byte) T {
	t.Helper()
	var v struct{ Data T }
	if err := json.Unmarshal(body, &v); err != nil {
		t.Fatal(err)
	}
	return v.Data
}

type subResp struct {
	Plan        string
	PendingPlan string
	Status      string
	Usage       struct{ Seats, ApiCalls, StorageGb int }
	Plans       []map[string]any
}

func TestSubscriptionPermissions(t *testing.T) {
	h := newTestServer(time.Minute)
	if as(t, h, "viewer@nexus.dev").call("GET", "/api/v1/subscription", nil).Code != 403 {
		t.Error("viewer must not read subscription")
	}
	m := as(t, h, "manager@nexus.dev")
	if m.call("GET", "/api/v1/subscription", nil).Code != 200 || m.call("GET", "/api/v1/subscription/invoices", nil).Code != 200 {
		t.Error("manager can read")
	}
	if m.call("PUT", "/api/v1/subscription/plan", map[string]string{"plan": "enterprise"}).Code != 403 {
		t.Error("manager must not change the plan")
	}
	if m.call("POST", "/api/v1/subscription/cancel", nil).Code != 403 {
		t.Error("manager must not cancel")
	}
}

func TestPlanChangeRules(t *testing.T) {
	h := newTestServer(time.Minute)
	admin := as(t, h, "admin@nexus.dev")
	get := func() subResp { return decode[subResp](t, admin.call("GET", "/api/v1/subscription", nil).Body.Bytes()) }

	s := get()
	if s.Plan != "growth" || len(s.Plans) != 3 || s.Usage.Seats < 2000 {
		t.Fatalf("unexpected subscription: %+v", s)
	}
	if rec := admin.call("PUT", "/api/v1/subscription/plan", map[string]string{"plan": "growth"}); rec.Code != 409 {
		t.Errorf("same plan: %d", rec.Code)
	}
	if rec := admin.call("PUT", "/api/v1/subscription/plan", map[string]string{"plan": "gold"}); rec.Code != 422 {
		t.Errorf("unknown plan: %d", rec.Code)
	}
	// Starter has 500 seats; ~2,900 are in use.
	if rec := admin.call("PUT", "/api/v1/subscription/plan", map[string]string{"plan": "starter"}); rec.Code != 422 || errCode(rec) != "DOWNGRADE_BLOCKED" {
		t.Errorf("downgrade should be blocked: %d %s", rec.Code, rec.Body)
	}

	// Upgrade is immediate and produces a prorated invoice plus a notification.
	before := len(decode[[]map[string]any](t, admin.call("GET", "/api/v1/subscription/invoices", nil).Body.Bytes()))
	unreadBefore := decode[map[string]int](t, admin.call("GET", "/api/v1/notifications/unread-count", nil).Body.Bytes())["unread"]
	if rec := admin.call("PUT", "/api/v1/subscription/plan", map[string]string{"plan": "enterprise"}); rec.Code != 200 {
		t.Fatalf("upgrade: %d %s", rec.Code, rec.Body)
	}
	if get().Plan != "enterprise" {
		t.Error("upgrade should apply immediately")
	}
	after := decode[[]map[string]any](t, admin.call("GET", "/api/v1/subscription/invoices", nil).Body.Bytes())
	if len(after) != before+1 || after[0]["status"] != "paid" {
		t.Errorf("expected one new paid invoice, got %d -> %d", before, len(after))
	}
	if admin.call("GET", "/api/v1/notifications/unread-count", nil); decode[map[string]int](t, admin.call("GET", "/api/v1/notifications/unread-count", nil).Body.Bytes())["unread"] != unreadBefore+1 {
		t.Error("upgrade should notify the actor")
	}

	// Downgrade to growth is allowed but only scheduled; choosing the current plan cancels it.
	if rec := admin.call("PUT", "/api/v1/subscription/plan", map[string]string{"plan": "growth"}); rec.Code != 200 {
		t.Fatalf("downgrade: %d %s", rec.Code, rec.Body)
	}
	if s := get(); s.Plan != "enterprise" || s.PendingPlan != "growth" {
		t.Errorf("downgrade should be pending: %+v", s)
	}
	admin.call("PUT", "/api/v1/subscription/plan", map[string]string{"plan": "enterprise"})
	if get().PendingPlan != "" {
		t.Error("picking the current plan should clear the scheduled downgrade")
	}
}

func TestCancelAndResume(t *testing.T) {
	h := newTestServer(time.Minute)
	admin := as(t, h, "admin@nexus.dev")
	if admin.call("POST", "/api/v1/subscription/resume", nil).Code != 409 {
		t.Error("resume without a pending cancel should conflict")
	}
	if admin.call("POST", "/api/v1/subscription/cancel", nil).Code != 200 {
		t.Fatal("cancel")
	}
	if s := decode[subResp](t, admin.call("GET", "/api/v1/subscription", nil).Body.Bytes()); s.Status != "cancelling" {
		t.Errorf("status %q", s.Status)
	}
	if admin.call("POST", "/api/v1/subscription/resume", nil).Code != 200 {
		t.Fatal("resume")
	}
}

type noteList struct {
	Data []struct {
		ID   string
		Read bool
	}
	Meta struct{ Total, Unread, Page, PageSize, TotalPages int }
}

func listNotes(t *testing.T, c client, q string) noteList {
	rec := c.call("GET", "/api/v1/notifications"+q, nil)
	if rec.Code != 200 {
		t.Fatalf("list: %d %s", rec.Code, rec.Body)
	}
	var l noteList
	_ = json.Unmarshal(rec.Body.Bytes(), &l)
	return l
}

func TestNotificationsLifecycleAndIsolation(t *testing.T) {
	h := newTestServer(time.Minute)
	a, v := as(t, h, "admin@nexus.dev"), as(t, h, "viewer@nexus.dev")

	all := listNotes(t, a, "?pageSize=100")
	if all.Meta.Total < 20 || all.Meta.Unread == 0 || all.Meta.Unread == all.Meta.Total {
		t.Fatalf("seed should be a mix of read and unread: %+v", all.Meta)
	}
	unread := listNotes(t, a, "?filter=unread&pageSize=100")
	if unread.Meta.Total != all.Meta.Unread {
		t.Errorf("unread filter total %d != unread %d", unread.Meta.Total, all.Meta.Unread)
	}
	if p2 := listNotes(t, a, "?pageSize=10&page=2"); len(p2.Data) != 10 || p2.Meta.Page != 2 {
		t.Errorf("pagination: %+v", p2.Meta)
	}

	id := unread.Data[0].ID
	if rec := a.call("PATCH", "/api/v1/notifications/"+id, map[string]bool{"read": true}); rec.Code != 200 {
		t.Fatalf("mark read: %d", rec.Code)
	}
	if listNotes(t, a, "").Meta.Unread != all.Meta.Unread-1 {
		t.Error("unread count should drop by one")
	}
	a.call("PATCH", "/api/v1/notifications/"+id, map[string]bool{"read": false})
	if listNotes(t, a, "").Meta.Unread != all.Meta.Unread {
		t.Error("marking unread should restore the count")
	}

	// One user cannot touch another user's notifications.
	if rec := v.call("PATCH", "/api/v1/notifications/"+id, map[string]bool{"read": true}); rec.Code != 404 {
		t.Errorf("cross-user access should 404, got %d", rec.Code)
	}
	if rec := v.call("DELETE", "/api/v1/notifications/"+id, nil); rec.Code != 404 {
		t.Errorf("cross-user delete should 404, got %d", rec.Code)
	}

	if rec := a.call("DELETE", "/api/v1/notifications/"+id, nil); rec.Code != 204 {
		t.Fatalf("delete: %d", rec.Code)
	}
	if a.call("DELETE", "/api/v1/notifications/"+id, nil).Code != 404 {
		t.Error("second delete should 404")
	}
	if rec := a.call("POST", "/api/v1/notifications/read-all", nil); rec.Code != 200 || listNotes(t, a, "").Meta.Unread != 0 {
		t.Error("read-all should clear unread")
	}
	if a.call("POST", "/api/v1/notifications/clear-read", nil).Code != 200 || listNotes(t, a, "").Meta.Total != 0 {
		t.Error("clear-read should empty an all-read inbox")
	}
	if a.call("GET", "/api/v1/notifications?pageSize=500", nil).Code != 422 || a.call("GET", "/api/v1/notifications?filter=x", nil).Code != 422 {
		t.Error("bad query should be 422")
	}
}

func TestPreferencesControlNotifications(t *testing.T) {
	h := newTestServer(time.Minute)
	a := as(t, h, "admin@nexus.dev")
	if rec := a.call("PUT", "/api/v1/me/preferences", map[string]any{"notifications": map[string]bool{"billing": false, "security": true, "team": true, "product": false, "weeklyDigest": true}}); rec.Code != 200 {
		t.Fatalf("prefs: %d %s", rec.Code, rec.Body)
	}
	if rec := a.call("PUT", "/api/v1/me/preferences", map[string]any{"notifications": map[string]bool{"security": false}}); rec.Code != 422 {
		t.Errorf("security alerts cannot be disabled: %d", rec.Code)
	}
	before := listNotes(t, a, "").Meta.Total
	a.call("PUT", "/api/v1/subscription/plan", map[string]string{"plan": "enterprise"})
	if listNotes(t, a, "").Meta.Total != before {
		t.Error("billing notifications are off, so the upgrade must not notify")
	}
}

func TestProfileAndOrgSettings(t *testing.T) {
	h := newTestServer(time.Minute)
	a, m, v := as(t, h, "admin@nexus.dev"), as(t, h, "manager@nexus.dev"), as(t, h, "viewer@nexus.dev")

	rec := v.call("PATCH", "/api/v1/me/profile", map[string]string{"name": "Victor Viewer", "title": "Analyst", "timezone": "Asia/Tokyo"})
	if rec.Code != 200 {
		t.Fatalf("profile: %d %s", rec.Code, rec.Body)
	}
	got := decode[map[string]any](t, v.call("GET", "/api/v1/me/profile", nil).Body.Bytes())
	if got["name"] != "Victor Viewer" || got["title"] != "Analyst" || got["timezone"] != "Asia/Tokyo" {
		t.Errorf("profile not persisted: %v", got)
	}
	if v.call("PATCH", "/api/v1/me/profile", map[string]string{"timezone": "Mars/Base"}).Code != 422 || v.call("PATCH", "/api/v1/me/profile", map[string]string{"name": "x"}).Code != 422 {
		t.Error("invalid profile should be 422")
	}
	if v.call("PATCH", "/api/v1/me/profile", map[string]string{"email": "x@y.io"}).Code != 400 {
		t.Error("email is not editable here")
	}

	// Org: everyone with org:read sees it, only org:update edits it.
	if v.call("GET", "/api/v1/org", nil).Code != 403 {
		t.Error("viewer must not read org")
	}
	if m.call("GET", "/api/v1/org", nil).Code != 200 || m.call("PATCH", "/api/v1/org", map[string]string{"name": "Hacked"}).Code != 403 {
		t.Error("manager reads but cannot edit org")
	}
	for name, body := range map[string]map[string]string{
		"name": {"name": "A"}, "website": {"website": "ftp://x"}, "email": {"billingEmail": "nope"}, "tz": {"timezone": "x"}, "role": {"defaultRole": "admin"},
	} {
		if a.call("PATCH", "/api/v1/org", body).Code != 422 {
			t.Errorf("%s should be rejected", name)
		}
	}
	if rec := a.call("PATCH", "/api/v1/org", map[string]string{"name": "Acme Ltd", "website": ""}); rec.Code != 200 {
		t.Fatalf("org update: %d %s", rec.Code, rec.Body)
	}
	if o := decode[map[string]any](t, m.call("GET", "/api/v1/org", nil).Body.Bytes()); o["name"] != "Acme Ltd" {
		t.Errorf("org not persisted: %v", o)
	}
}

func TestChangePassword(t *testing.T) {
	h := newTestServer(time.Minute)
	a := as(t, h, "admin@nexus.dev")
	if a.call("POST", "/api/v1/me/password", map[string]string{"currentPassword": "Password123!", "newPassword": "NewPassw0rd!!"}).Code != 403 {
		t.Error("demo accounts keep their password")
	}
	// Generated users share the demo password, so one of them can exercise the real flow.
	var email string
	for _, u := range a.list("?status=active&pageSize=50").Data {
		if u["protected"] == false {
			email = u["email"].(string)
			break
		}
	}
	u := as(t, h, email)
	pw := func(cur, next string) int {
		return u.call("POST", "/api/v1/me/password", map[string]string{"currentPassword": cur, "newPassword": next}).Code
	}
	if pw("wrong-password", "NewPassw0rd!!") != 422 || pw("Password123!", "short") != 422 || pw("Password123!", "Password123!") != 422 {
		t.Error("bad current password, short password and unchanged password should be 422")
	}
	if pw("Password123!", "NewPassw0rd!!") != 204 {
		t.Fatal("valid change should succeed")
	}
	if do(t, h, "POST", "/api/v1/auth/login", "", map[string]string{"email": email, "password": "Password123!"}).Code != 401 {
		t.Error("old password must stop working")
	}
	if do(t, h, "POST", "/api/v1/auth/login", "", map[string]string{"email": email, "password": "NewPassw0rd!!"}).Code != 200 {
		t.Error("new password must work")
	}
}
