package store

import (
	"errors"
	"slices"
	"testing"
	"time"

	"nexus/server/internal/auth"
)

func TestSeedIsDeterministicAndConsistent(t *testing.T) {
	a, b := New(), New()
	ua, na := a.ListUsers(UserQuery{Sort: "email", Page: 1, PageSize: 5})
	ub, nb := b.ListUsers(UserQuery{Sort: "email", Page: 1, PageSize: 5})
	if na != nb || na < 2000 {
		t.Fatalf("totals differ or are too small: %d %d", na, nb)
	}
	for i := range ua {
		if ua[i].Email != ub[i].Email {
			t.Fatal("seed data must be deterministic")
		}
	}
	last := a.Analytics.Range(a.Analytics.Last(), a.Analytics.Last())
	if len(last) != 1 || last[0].TotalUsers != na {
		t.Errorf("user total (%d) should match analytics (%d)", na, last[0].TotalUsers)
	}
}

func TestListUsersFilterSortPage(t *testing.T) {
	s := New()
	all, total := s.ListUsers(UserQuery{Page: 1, PageSize: 10})
	if len(all) != 10 || total < 2000 {
		t.Fatalf("page size not honoured: %d of %d", len(all), total)
	}
	admins, n := s.ListUsers(UserQuery{Role: "admin", Page: 1, PageSize: 100})
	if n == 0 || !slices.ContainsFunc(admins, func(u User) bool { return u.ID == "u_admin" }) {
		t.Error("role filter should include the demo admin")
	}
	for _, u := range admins {
		if u.Role != auth.RoleAdmin {
			t.Fatal("role filter leaked another role")
		}
	}
	// Search is case-insensitive and matches name or email.
	hits, _ := s.ListUsers(UserQuery{Q: "AVERY", Page: 1, PageSize: 10})
	if len(hits) != 1 || hits[0].ID != "u_admin" {
		t.Errorf("search: %+v", hits)
	}
	// Sorting is stable across pages: no row repeats or goes missing.
	seen := map[string]bool{}
	for page := 1; page <= 3; page++ {
		rows, _ := s.ListUsers(UserQuery{Sort: "name", Page: page, PageSize: 50})
		for _, u := range rows {
			if seen[u.ID] {
				t.Fatalf("%s appeared twice across pages", u.ID)
			}
			seen[u.ID] = true
		}
	}
	asc, _ := s.ListUsers(UserQuery{Sort: "name", Page: 1, PageSize: 50})
	desc, _ := s.ListUsers(UserQuery{Sort: "name", Desc: true, Page: 1, PageSize: 50})
	if asc[0].Name > asc[1].Name || desc[0].Name < desc[1].Name {
		t.Error("sort direction not applied")
	}
}

func TestUserCRUD(t *testing.T) {
	s := New()
	u, err := s.CreateUser(User{Name: "Test", Email: "New@Example.com", Role: auth.RoleViewer, Department: "Sales"})
	if err != nil || u.ID == "" || u.Status != "invited" || u.Email != "new@example.com" {
		t.Fatalf("create: %v %+v", err, u)
	}
	if _, err := s.CreateUser(User{Name: "Dup", Email: "NEW@example.com"}); !errors.Is(err, ErrEmailTaken) {
		t.Errorf("emails are unique case-insensitively, got %v", err)
	}
	name := "Renamed"
	got, err := s.UpdateUser(u.ID, UserPatch{Name: &name})
	if err != nil || got.Name != "Renamed" {
		t.Fatalf("update: %v %+v", err, got)
	}
	taken := "admin@nexus.dev"
	if _, err := s.UpdateUser(u.ID, UserPatch{Email: &taken}); !errors.Is(err, ErrEmailTaken) {
		t.Errorf("update must not steal another email, got %v", err)
	}
	if err := s.DeleteUser(u.ID); err != nil {
		t.Fatal(err)
	}
	if _, ok := s.FindByID(u.ID); ok {
		t.Error("deleted user still found")
	}
	if err := s.DeleteUser(u.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("second delete: %v", err)
	}
}

func TestPlanChangeBillingRules(t *testing.T) {
	s := New()
	if _, _, err := s.ChangePlan("gold"); !errors.Is(err, ErrUnknownPlan) {
		t.Errorf("unknown plan: %v", err)
	}
	if _, _, err := s.ChangePlan("growth"); !errors.Is(err, ErrSamePlan) {
		t.Errorf("same plan: %v", err)
	}
	var blocked *DowngradeBlockedError
	if _, _, err := s.ChangePlan("starter"); !errors.As(err, &blocked) {
		t.Errorf("starter cannot hold the current seat count: %v", err)
	}
	sub, inv, err := s.ChangePlan("enterprise")
	if err != nil || sub.Plan != "enterprise" || inv == nil || inv.Amount < 0 || inv.Amount > 400 {
		t.Fatalf("upgrade: %v %+v %+v", err, sub, inv)
	}
	sub, inv, err = s.ChangePlan("growth")
	if err != nil || sub.Plan != "enterprise" || sub.PendingPlan != "growth" || inv != nil {
		t.Fatalf("downgrade should only be scheduled: %v %+v", err, sub)
	}
}

func TestNotificationsAreScopedPerUserAndRespectPreferences(t *testing.T) {
	s := New()
	a := s.ListNotifications("u_admin", false, 1, 100)
	v := s.ListNotifications("u_viewer", false, 1, 100)
	if a.Total == 0 || len(a.Items) == 0 || a.Items[0].ID == v.Items[0].ID {
		t.Error("each user has their own inbox")
	}
	if !slices.IsSortedFunc(a.Items, func(x, y Notification) int { return y.CreatedAt.Compare(x.CreatedAt) }) {
		t.Error("newest first")
	}
	s.SetPreferences("u_admin", Prefs{Notifications: NotificationPrefs{Security: true}})
	before := s.UnreadCount("u_admin")
	s.Notify("u_admin", CatBilling, "x", "y", "")
	if s.UnreadCount("u_admin") != before {
		t.Error("a disabled category must not notify")
	}
	s.Notify("u_admin", CatSecurity, "x", "y", "")
	if s.UnreadCount("u_admin") != before+1 {
		t.Error("an enabled category must notify")
	}
	_ = time.Now
}
