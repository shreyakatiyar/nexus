package store

import (
	"fmt"
	"math/rand/v2"
	"strings"
	"time"

	"nexus/server/internal/auth"
)

var Departments = []string{"Engineering", "Sales", "Marketing", "Support", "Finance", "Operations", "Design", "People"}
var UserStatuses = []string{"active", "invited", "suspended"}

var firstNames = []string{"Aarav", "Maya", "Liam", "Sofia", "Noah", "Priya", "Ethan", "Zara", "Lucas", "Amara", "Mateo", "Chloe", "Omar", "Hannah", "Kenji", "Isla", "Diego", "Nora", "Arjun", "Elena", "Felix", "Grace", "Hugo", "Ines", "Jonas", "Kira", "Leo", "Mila", "Nico", "Olive", "Pablo", "Quinn", "Rosa", "Sam", "Tara", "Uma", "Victor", "Wren", "Xavier", "Yara"}
var lastNames = []string{"Patel", "Nguyen", "Garcia", "Kim", "Okafor", "Rossi", "Schmidt", "Tanaka", "Silva", "Haddad", "Larsen", "Mehta", "Novak", "Ortiz", "Petrov", "Quinn", "Reyes", "Sato", "Torres", "Ueda", "Vasquez", "Walker", "Xu", "Young", "Zhang", "Alvarez", "Brown", "Chen", "Dubois", "Evans"}
var domains = []string{"acme.io", "northwind.co", "globex.com", "initech.dev", "umbrella.health", "stark.systems", "hooli.net", "wayne.tech"}

// seedUsers fills the store so the total matches the analytics history, and so signup dates
// line up with the user-growth chart (each day gets as many users as that day's NewUsers).
func seedUsers(s *Store, passwordHash string) {
	r := rand.New(rand.NewPCG(11, 5))
	days := s.Analytics.days
	target := days[len(days)-1].TotalUsers - len(s.users)

	// Join dates: users that existed before the history window, then per-day signups.
	var joined []time.Time
	first := s.Analytics.First()
	prior := days[0].TotalUsers - days[0].NewUsers
	for i := 0; i < prior; i++ {
		joined = append(joined, first.AddDate(0, 0, -1-r.IntN(540)).Add(time.Duration(r.IntN(86400))*time.Second))
	}
	for _, d := range days {
		for i := 0; i < d.NewUsers; i++ {
			joined = append(joined, d.Date.Add(time.Duration(r.IntN(86400))*time.Second))
		}
	}
	if len(joined) > target {
		joined = joined[len(joined)-target:]
	}

	now := time.Now().UTC()
	used := make(map[string]bool, len(joined))
	for _, u := range s.users {
		used[u.Email] = true
	}
	for i, created := range joined {
		fn, ln := firstNames[r.IntN(len(firstNames))], lastNames[r.IntN(len(lastNames))]
		email := strings.ToLower(fn+"."+ln) + "@" + domains[r.IntN(len(domains))]
		for n := 2; used[email]; n++ {
			email = fmt.Sprintf("%s.%s%d@%s", strings.ToLower(fn), strings.ToLower(ln), n, strings.SplitN(email, "@", 2)[1])
		}
		used[email] = true

		role := auth.RoleViewer
		switch x := r.Float64(); {
		case x < 0.03:
			role = auth.RoleAdmin
		case x < 0.20:
			role = auth.RoleManager
		}
		status := "active"
		var last *time.Time
		switch x := r.Float64(); {
		case x < 0.08:
			status = "invited"
		case x < 0.13:
			status = "suspended"
		}
		if status != "invited" {
			t := now.Add(-time.Duration(r.IntN(30*24*60)) * time.Minute)
			if t.Before(created) {
				t = created
			}
			last = &t
		}
		id := fmt.Sprintf("u_%05d", i+1)
		s.users[id] = &User{
			ID: id, Name: fn + " " + ln, Email: email, Role: role, Status: status,
			Department: Departments[r.IntN(len(Departments))], CreatedAt: created, LastActiveAt: last,
			PasswordHash: passwordHash,
		}
	}
}
