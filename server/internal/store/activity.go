package store

import (
	"math/rand/v2"
	"strconv"
	"time"
)

// Activity is one entry in the audit/activity feed. The client composes the sentence
// from Type, Actor and Target so wording stays a presentation concern.
type Activity struct {
	ID        string    `json:"id"`
	Type      string    `json:"type"`
	Actor     string    `json:"actor"`
	Target    string    `json:"target"`
	CreatedAt time.Time `json:"createdAt"`
}

var (
	actors  = []string{"Avery Admin", "Morgan Manager", "Priya Nair", "Diego Alvarez", "Sana Okafor", "Liam Chen", "Hannah Weber", "System"}
	targets = []string{"Acme Robotics", "Northwind Labs", "Globex Corp", "Initech", "Umbrella Health", "Stark Logistics", "Hooli", "Wayne Systems", "Soylent Foods", "Vandelay Imports"}
	kinds   = []string{"user.created", "user.created", "invoice.paid", "invoice.paid", "subscription.upgraded", "subscription.downgraded", "subscription.cancelled", "user.role_changed", "user.suspended", "invoice.failed"}
)

// NewActivity builds ~120 events, newest first, spread over the last two weeks.
func NewActivity() []Activity {
	r := rand.New(rand.NewPCG(9, 3))
	now := time.Now().UTC()
	out := make([]Activity, 0, 120)
	at := now.Add(-3 * time.Minute)
	for i := 0; i < 120; i++ {
		kind := kinds[r.IntN(len(kinds))]
		actor := actors[r.IntN(len(actors))]
		if kind == "invoice.paid" || kind == "invoice.failed" {
			actor = "System"
		}
		out = append(out, Activity{
			ID:        "act_" + strconv.Itoa(i+1),
			Type:      kind,
			Actor:     actor,
			Target:    targets[r.IntN(len(targets))],
			CreatedAt: at,
		})
		at = at.Add(-time.Duration(8+r.IntN(260)) * time.Minute)
	}
	return out
}
