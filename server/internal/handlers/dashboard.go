package handlers

import (
	"net/http"
	"strconv"

	"nexus/server/internal/httpx"
	"nexus/server/internal/store"
)

type kpi struct {
	Value     float64   `json:"value"`
	Previous  float64   `json:"previous"`
	Change    *float64  `json:"change"`
	Sparkline []float64 `json:"sparkline,omitempty"`
}

// Summary returns the headline KPIs for the selected window, each compared with the
// equal-length window before it. Monthly growth is always a trailing-30-day comparison.
func (h *Analytics) Summary(w http.ResponseWriter, r *http.Request) {
	rg, ok := h.parseRange(w, r)
	if !ok {
		return
	}
	a := h.Store.Analytics
	buckets := store.Aggregate(rg.days, rg.granularity)

	revenueSpark := make([]float64, 0, len(buckets))
	usersSpark := make([]float64, 0, len(buckets))
	subsSpark := make([]float64, 0, len(buckets))
	for _, b := range buckets {
		revenueSpark = append(revenueSpark, round2(b.Day.TotalRevenue()))
		usersSpark = append(usersSpark, float64(b.Day.TotalUsers))
		subsSpark = append(subsSpark, float64(b.Day.TotalActive()))
	}

	endOf := func(days []store.Day) store.Day {
		if len(days) == 0 {
			return store.Day{}
		}
		return days[len(days)-1]
	}
	cur, prev := endOf(rg.days), endOf(rg.prevDays)
	revenue, prevRevenue := store.SumRevenue(rg.days), store.SumRevenue(rg.prevDays)

	last30 := a.Range(a.Last().AddDate(0, 0, -29), a.Last())
	prior30 := a.Range(a.Last().AddDate(0, 0, -59), a.Last().AddDate(0, 0, -30))
	g := store.SumRevenue(last30)
	gPrev := store.SumRevenue(prior30)

	httpx.Data(w, http.StatusOK, map[string]any{
		"from": rg.from.Format(dateLayout), "to": rg.to.Format(dateLayout), "granularity": rg.granularity,
		"kpis": map[string]kpi{
			"revenue":             {Value: round2(revenue), Previous: round2(prevRevenue), Change: change(revenue, prevRevenue), Sparkline: revenueSpark},
			"users":               {Value: float64(cur.TotalUsers), Previous: float64(prev.TotalUsers), Change: change(float64(cur.TotalUsers), float64(prev.TotalUsers)), Sparkline: usersSpark},
			"activeSubscriptions": {Value: float64(cur.TotalActive()), Previous: float64(prev.TotalActive()), Change: change(float64(cur.TotalActive()), float64(prev.TotalActive())), Sparkline: subsSpark},
			"monthlyGrowth":       {Value: valueOrZero(change(g, gPrev)), Previous: 0, Change: nil},
		},
	})
}

func valueOrZero(p *float64) float64 {
	if p == nil {
		return 0
	}
	return *p
}

// Activity returns the most recent events, newest first.
func (h *Analytics) Activity(w http.ResponseWriter, r *http.Request) {
	limit := 10
	if v := r.URL.Query().Get("limit"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n < 1 || n > 50 {
			httpx.ValidationError(w, map[string]string{"limit": "Must be between 1 and 50."})
			return
		}
		limit = n
	}
	items := h.Store.Activity
	if limit < len(items) {
		items = items[:limit]
	}
	httpx.Data(w, http.StatusOK, items)
}
