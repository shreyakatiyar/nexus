package server

import (
	"encoding/json"
	"math"
	"testing"
	"time"
)

func get(t *testing.T, path, email string) (int, map[string]any) {
	t.Helper()
	h := newTestServer(time.Minute)
	s := login(t, h, email)
	rec := do(t, h, "GET", path, s.Data.AccessToken, nil)
	var body map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &body)
	return rec.Code, body
}

func TestAnalyticsRequiresAuth(t *testing.T) {
	h := newTestServer(time.Minute)
	for _, p := range []string{"/api/v1/dashboard/summary", "/api/v1/analytics/revenue", "/api/v1/dashboard/activity"} {
		if rec := do(t, h, "GET", p, "", nil); rec.Code != 401 {
			t.Errorf("%s without token: want 401, got %d", p, rec.Code)
		}
	}
}

func TestViewerCanReadAnalytics(t *testing.T) {
	for _, p := range []string{"/api/v1/dashboard/summary", "/api/v1/analytics/revenue", "/api/v1/analytics/user-growth", "/api/v1/analytics/subscriptions", "/api/v1/dashboard/activity"} {
		if code, _ := get(t, p, "viewer@nexus.dev"); code != 200 {
			t.Errorf("viewer GET %s: want 200, got %d", p, code)
		}
	}
}

func TestRevenueTotalsMatchPoints(t *testing.T) {
	code, body := get(t, "/api/v1/analytics/revenue?granularity=week", "admin@nexus.dev")
	if code != 200 {
		t.Fatalf("status %d", code)
	}
	data := body["data"].(map[string]any)
	sum := 0.0
	for _, p := range data["points"].([]any) {
		sum += p.(map[string]any)["total"].(float64)
	}
	total := data["summary"].(map[string]any)["total"].(float64)
	if math.Abs(sum-total) > 1 { // rounding per bucket
		t.Errorf("points sum %.2f != summary total %.2f", sum, total)
	}
	if data["granularity"] != "week" {
		t.Errorf("granularity not honoured: %v", data["granularity"])
	}
}

func TestRangeValidation(t *testing.T) {
	cases := map[string]string{
		"bad date":        "/api/v1/analytics/revenue?from=yesterday",
		"reversed":        "/api/v1/analytics/revenue?from=2026-02-01&to=2026-01-01",
		"too long":        "/api/v1/analytics/revenue?from=2020-01-01&to=2026-01-01",
		"bad granularity": "/api/v1/analytics/revenue?granularity=hour",
		"bad limit":       "/api/v1/dashboard/activity?limit=0",
	}
	for name, path := range cases {
		if code, _ := get(t, path, "admin@nexus.dev"); code != 422 {
			t.Errorf("%s: want 422, got %d", name, code)
		}
	}
}

func TestDefaultsAndActivity(t *testing.T) {
	_, body := get(t, "/api/v1/analytics/user-growth", "admin@nexus.dev")
	data := body["data"].(map[string]any)
	if n := len(data["points"].([]any)); n != 30 {
		t.Errorf("default window should be 30 daily points, got %d", n)
	}
	_, act := get(t, "/api/v1/dashboard/activity?limit=5", "admin@nexus.dev")
	items := act["data"].([]any)
	if len(items) != 5 {
		t.Fatalf("want 5 activities, got %d", len(items))
	}
	if items[0].(map[string]any)["createdAt"].(string) < items[1].(map[string]any)["createdAt"].(string) {
		t.Error("activity must be newest first")
	}
}

func TestSummaryShape(t *testing.T) {
	_, body := get(t, "/api/v1/dashboard/summary", "admin@nexus.dev")
	kpis := body["data"].(map[string]any)["kpis"].(map[string]any)
	for _, k := range []string{"revenue", "users", "activeSubscriptions", "monthlyGrowth"} {
		if _, ok := kpis[k]; !ok {
			t.Errorf("missing kpi %s", k)
		}
	}
	if len(kpis["revenue"].(map[string]any)["sparkline"].([]any)) != 30 {
		t.Error("revenue sparkline should have one point per day in a 30-day window")
	}
}

func TestAutoGranularityAndPartialBuckets(t *testing.T) {
	// A Wednesday-to-Tuesday window of 91 days, relative to today so the test never ages out.
	to := time.Now().UTC().AddDate(0, 0, -1)
	for to.Weekday() != time.Tuesday {
		to = to.AddDate(0, 0, -1)
	}
	from := to.AddDate(0, 0, -90)
	_, body := get(t, "/api/v1/analytics/revenue?from="+from.Format("2006-01-02")+"&to="+to.Format("2006-01-02"), "admin@nexus.dev")
	data := body["data"].(map[string]any)
	if data["granularity"] != "week" {
		t.Fatalf("90-day window should auto-select weekly, got %v", data["granularity"])
	}
	pts := data["points"].([]any)
	if !pts[0].(map[string]any)["partial"].(bool) {
		t.Error("first bucket starts mid-week and must be flagged partial")
	}
	if !pts[len(pts)-1].(map[string]any)["partial"].(bool) {
		t.Error("last bucket ends mid-week and must be flagged partial")
	}
	if pts[len(pts)/2].(map[string]any)["partial"].(bool) {
		t.Error("interior bucket must not be partial")
	}
}
