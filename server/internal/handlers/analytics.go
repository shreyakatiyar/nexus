package handlers

import (
	"math"
	"net/http"
	"strconv"
	"time"

	"nexus/server/internal/httpx"
	"nexus/server/internal/store"
)

const (
	dateLayout   = "2006-01-02"
	maxRangeDays = 400
)

// Analytics serves the dashboard and analytics endpoints from the in-memory history.
type Analytics struct {
	Store *store.Store
}

// dateRange is a validated query window plus the equal-length window before it.
type dateRange struct {
	from, to       time.Time
	prevFrom       time.Time
	prevTo         time.Time
	granularity    string
	days, prevDays []store.Day
}

// parseRange reads ?from&to&granularity. Defaults to the last 30 days. The end is
// clamped to today, and the granularity is chosen from the span unless supplied.
func (h *Analytics) parseRange(w http.ResponseWriter, r *http.Request) (dateRange, bool) {
	q := r.URL.Query()
	a := h.Store.Analytics
	to := a.Last()
	from := to.AddDate(0, 0, -29)
	fields := map[string]string{}

	if v := q.Get("to"); v != "" {
		if t, err := time.Parse(dateLayout, v); err != nil {
			fields["to"] = "Use the format YYYY-MM-DD."
		} else {
			to = t
		}
	}
	if v := q.Get("from"); v != "" {
		if t, err := time.Parse(dateLayout, v); err != nil {
			fields["from"] = "Use the format YYYY-MM-DD."
		} else {
			from = t
		}
	} else if q.Get("to") != "" {
		from = to.AddDate(0, 0, -29)
	}
	if len(fields) > 0 {
		httpx.ValidationError(w, fields)
		return dateRange{}, false
	}
	if to.After(a.Last()) {
		to = a.Last()
	}
	if from.After(to) {
		httpx.ValidationError(w, map[string]string{"from": "Start date must be on or before the end date."})
		return dateRange{}, false
	}
	span := int(to.Sub(from).Hours()/24) + 1
	if span > maxRangeDays {
		httpx.ValidationError(w, map[string]string{"from": "Date range cannot exceed " + strconv.Itoa(maxRangeDays) + " days."})
		return dateRange{}, false
	}

	gran := q.Get("granularity")
	switch gran {
	case "day", "week", "month":
	case "":
		switch {
		case span <= 45:
			gran = "day"
		case span <= 180:
			gran = "week"
		default:
			gran = "month"
		}
	default:
		httpx.ValidationError(w, map[string]string{"granularity": "Must be day, week or month."})
		return dateRange{}, false
	}

	prevTo := from.AddDate(0, 0, -1)
	prevFrom := prevTo.AddDate(0, 0, -(span - 1))
	return dateRange{
		from: from, to: to, prevFrom: prevFrom, prevTo: prevTo, granularity: gran,
		days: a.Range(from, to), prevDays: a.Range(prevFrom, prevTo),
	}, true
}

// isPartial reports whether a bucket covers fewer days than its full period, because the
// requested window starts or ends inside it. Clients flag these so an edge bucket is not
// mistaken for a real dip.
func isPartial(b store.Bucket, granularity string, from, to time.Time) bool {
	var end time.Time
	switch granularity {
	case "week":
		end = b.Date.AddDate(0, 0, 6)
	case "month":
		end = b.Date.AddDate(0, 1, -1)
	default:
		return false
	}
	return b.Date.Before(from) || end.After(to)
}

// change returns (current-previous)/previous, or nil when there is no baseline.
func change(current, previous float64) *float64 {
	if previous == 0 {
		return nil
	}
	v := math.Round((current-previous)/previous*10000) / 10000
	return &v
}

func round2(v float64) float64 { return math.Round(v*100) / 100 }

func (h *Analytics) Revenue(w http.ResponseWriter, r *http.Request) {
	rg, ok := h.parseRange(w, r)
	if !ok {
		return
	}
	buckets := store.Aggregate(rg.days, rg.granularity)
	points := make([]map[string]any, 0, len(buckets))
	for _, b := range buckets {
		points = append(points, map[string]any{
			"date":       b.Date.Format(dateLayout),
			"partial":    isPartial(b, rg.granularity, rg.from, rg.to),
			"starter":    round2(b.Day.Revenue[0]),
			"growth":     round2(b.Day.Revenue[1]),
			"enterprise": round2(b.Day.Revenue[2]),
			"total":      round2(b.Day.TotalRevenue()),
		})
	}
	total, prev := store.SumRevenue(rg.days), store.SumRevenue(rg.prevDays)
	byPlan := map[string]float64{}
	for _, d := range rg.days {
		for i, p := range store.Plans {
			byPlan[p] += d.Revenue[i]
		}
	}
	for k, v := range byPlan {
		byPlan[k] = round2(v)
	}
	httpx.Data(w, http.StatusOK, map[string]any{
		"from": rg.from.Format(dateLayout), "to": rg.to.Format(dateLayout), "granularity": rg.granularity,
		"points": points,
		"summary": map[string]any{
			"total": round2(total), "previousTotal": round2(prev), "change": change(total, prev),
			"averagePerDay": round2(total / float64(max(len(rg.days), 1))), "byPlan": byPlan,
		},
	})
}

func (h *Analytics) UserGrowth(w http.ResponseWriter, r *http.Request) {
	rg, ok := h.parseRange(w, r)
	if !ok {
		return
	}
	buckets := store.Aggregate(rg.days, rg.granularity)
	points := make([]map[string]any, 0, len(buckets))
	for _, b := range buckets {
		points = append(points, map[string]any{
			"date": b.Date.Format(dateLayout), "partial": isPartial(b, rg.granularity, rg.from, rg.to), "newUsers": b.Day.NewUsers, "totalUsers": b.Day.TotalUsers,
		})
	}
	newUsers, prev := store.SumNewUsers(rg.days), store.SumNewUsers(rg.prevDays)
	totalUsers := 0
	if n := len(rg.days); n > 0 {
		totalUsers = rg.days[n-1].TotalUsers
	}
	httpx.Data(w, http.StatusOK, map[string]any{
		"from": rg.from.Format(dateLayout), "to": rg.to.Format(dateLayout), "granularity": rg.granularity,
		"points": points,
		"summary": map[string]any{
			"newUsers": newUsers, "previousNewUsers": prev,
			"change": change(float64(newUsers), float64(prev)), "totalUsers": totalUsers,
		},
	})
}

func (h *Analytics) Subscriptions(w http.ResponseWriter, r *http.Request) {
	rg, ok := h.parseRange(w, r)
	if !ok {
		return
	}
	buckets := store.Aggregate(rg.days, rg.granularity)
	points := make([]map[string]any, 0, len(buckets))
	for _, b := range buckets {
		points = append(points, map[string]any{
			"date": b.Date.Format(dateLayout), "partial": isPartial(b, rg.granularity, rg.from, rg.to), "newSubscriptions": b.Day.TotalNewSubs(),
			"cancelled": b.Day.TotalCancelled(), "active": b.Day.TotalActive(),
		})
	}

	var last store.Day
	newSubs, cancelled := 0, 0
	for _, d := range rg.days {
		last = d
		newSubs += d.TotalNewSubs()
		cancelled += d.TotalCancelled()
	}
	byPlan := make([]map[string]any, 0, 3)
	for i, p := range store.Plans {
		byPlan = append(byPlan, map[string]any{
			"plan": p, "count": last.ActiveSubs[i], "mrr": round2(float64(last.ActiveSubs[i]) * store.PlanPrice[i]),
		})
	}
	active := last.TotalActive()
	startActive := 0
	if len(rg.days) > 0 {
		first := rg.days[0]
		startActive = first.TotalActive() - first.TotalNewSubs() + first.TotalCancelled()
	}
	churn := 0.0
	if startActive > 0 {
		churn = math.Round(float64(cancelled)/float64(startActive)*10000) / 10000
	}
	// Status mix: trialing and past_due are derived shares of the active base.
	trialing, pastDue := int(math.Round(float64(active)*0.07)), int(math.Round(float64(active)*0.03))
	httpx.Data(w, http.StatusOK, map[string]any{
		"from": rg.from.Format(dateLayout), "to": rg.to.Format(dateLayout), "granularity": rg.granularity,
		"points": points,
		"byPlan": byPlan,
		"byStatus": []map[string]any{
			{"status": "active", "count": active},
			{"status": "trialing", "count": trialing},
			{"status": "past_due", "count": pastDue},
			{"status": "cancelled", "count": cancelled},
		},
		"summary": map[string]any{
			"active": active, "newSubscriptions": newSubs, "cancelled": cancelled,
			"net": newSubs - cancelled, "churnRate": churn,
		},
	})
}
