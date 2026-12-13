package store

import (
	"math"
	"math/rand/v2"
	"time"
)

// Plans in fixed order; the order is also the chart series order on the client.
var Plans = []string{"starter", "growth", "enterprise"}

// PlanPrice is the monthly price per plan in USD.
var PlanPrice = [3]float64{29, 99, 499}

const historyDays = 730

// Day is one day of business metrics. Flows (revenue, signups) are per-day;
// stocks (TotalUsers, ActiveSubs) are end-of-day values.
type Day struct {
	Date       time.Time
	Revenue    [3]float64
	NewUsers   int
	TotalUsers int
	NewSubs    [3]int
	Cancelled  [3]int
	ActiveSubs [3]int
}

func (d Day) TotalRevenue() float64 { return d.Revenue[0] + d.Revenue[1] + d.Revenue[2] }
func (d Day) TotalActive() int      { return d.ActiveSubs[0] + d.ActiveSubs[1] + d.ActiveSubs[2] }
func (d Day) TotalNewSubs() int     { return d.NewSubs[0] + d.NewSubs[1] + d.NewSubs[2] }
func (d Day) TotalCancelled() int   { return d.Cancelled[0] + d.Cancelled[1] + d.Cancelled[2] }

// Analytics is a read-only, deterministic two-year history ending today (UTC).
type Analytics struct {
	days []Day
}

func Today() time.Time {
	n := time.Now().UTC()
	return time.Date(n.Year(), n.Month(), n.Day(), 0, 0, 0, 0, time.UTC)
}

// poisson samples a small count (Knuth). Lambda stays well under 30 here.
func poisson(r *rand.Rand, lambda float64) int {
	if lambda <= 0 {
		return 0
	}
	l, k, p := math.Exp(-lambda), 0, 1.0
	for {
		k++
		p *= r.Float64()
		if p <= l {
			return k - 1
		}
	}
}

// NewAnalytics builds the history from a fixed seed so every run looks the same.
func NewAnalytics() *Analytics {
	r := rand.New(rand.NewPCG(42, 7))
	end := Today()
	start := end.AddDate(0, 0, -(historyDays - 1))

	rates := [3]float64{1.0, 0.4, 0.07}         // new subscriptions per day (before growth)
	churn := [3]float64{0.0017, 0.0010, 0.0005} // daily cancellation probability per subscriber
	stock := [3]int{150, 60, 10}
	users := 420

	days := make([]Day, 0, historyDays)
	for i := 0; i < historyDays; i++ {
		date := start.AddDate(0, 0, i)
		weekend := date.Weekday() == time.Saturday || date.Weekday() == time.Sunday
		season := 1 + 0.15*math.Sin(float64(i)/58.0) // slow wave so charts are not straight lines
		growth := 1 + 0.6*float64(i)/historyDays     // business grows over the two years
		dayFactor := season * growth
		if weekend {
			dayFactor *= 0.55
		}

		d := Day{Date: date}
		for p := 0; p < 3; p++ {
			d.NewSubs[p] = poisson(r, rates[p]*dayFactor)
			d.Cancelled[p] = poisson(r, float64(stock[p])*churn[p])
			if d.Cancelled[p] > stock[p] {
				d.Cancelled[p] = stock[p]
			}
			stock[p] += d.NewSubs[p] - d.Cancelled[p]
			d.ActiveSubs[p] = stock[p]
			// Daily recognised revenue: monthly price spread over 30 days, with billing noise.
			d.Revenue[p] = math.Round(float64(stock[p])*PlanPrice[p]/30*(0.94+0.12*r.Float64())*100) / 100
		}
		d.NewUsers = poisson(r, 3.1*dayFactor)
		users += d.NewUsers
		d.TotalUsers = users
		days = append(days, d)
	}
	return &Analytics{days: days}
}

func (a *Analytics) First() time.Time { return a.days[0].Date }
func (a *Analytics) Last() time.Time  { return a.days[len(a.days)-1].Date }

// Range returns days in [from, to], both clamped to available data.
func (a *Analytics) Range(from, to time.Time) []Day {
	if from.Before(a.First()) {
		from = a.First()
	}
	if to.After(a.Last()) {
		to = a.Last()
	}
	if from.After(to) {
		return nil
	}
	i := int(from.Sub(a.First()).Hours() / 24)
	j := int(to.Sub(a.First()).Hours()/24) + 1
	return a.days[i:j]
}

// Bucket is an aggregation of consecutive days.
type Bucket struct {
	Date time.Time // first day of the bucket
	Day  Day       // flows summed; stocks taken from the last day
}

func bucketStart(d time.Time, granularity string) time.Time {
	switch granularity {
	case "week":
		off := (int(d.Weekday()) + 6) % 7 // Monday-based weeks
		return d.AddDate(0, 0, -off)
	case "month":
		return time.Date(d.Year(), d.Month(), 1, 0, 0, 0, 0, time.UTC)
	default:
		return d
	}
}

// Aggregate groups days into buckets. Flows are summed, stocks use the last day's value.
func Aggregate(days []Day, granularity string) []Bucket {
	var out []Bucket
	for _, d := range days {
		key := bucketStart(d.Date, granularity)
		if n := len(out); n == 0 || !out[n-1].Date.Equal(key) {
			out = append(out, Bucket{Date: key, Day: Day{Date: key}})
		}
		b := &out[len(out)-1]
		for p := 0; p < 3; p++ {
			b.Day.Revenue[p] += d.Revenue[p]
			b.Day.NewSubs[p] += d.NewSubs[p]
			b.Day.Cancelled[p] += d.Cancelled[p]
			b.Day.ActiveSubs[p] = d.ActiveSubs[p]
		}
		b.Day.NewUsers += d.NewUsers
		b.Day.TotalUsers = d.TotalUsers
	}
	return out
}

// SumRevenue totals revenue across days.
func SumRevenue(days []Day) (total float64) {
	for _, d := range days {
		total += d.TotalRevenue()
	}
	return total
}

func SumNewUsers(days []Day) (total int) {
	for _, d := range days {
		total += d.NewUsers
	}
	return total
}
