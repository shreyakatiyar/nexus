package store

import (
	"fmt"
	"hash/fnv"
	"math/rand/v2"
	"sync"
	"time"
)

// Notification categories map onto the user's notification preferences.
const (
	CatBilling  = "billing"
	CatSecurity = "security"
	CatProduct  = "product"
	CatTeam     = "team"
)

type Notification struct {
	ID        string    `json:"id"`
	Category  string    `json:"category"`
	Title     string    `json:"title"`
	Body      string    `json:"body"`
	Href      string    `json:"href,omitempty"`
	CreatedAt time.Time `json:"createdAt"`
	Read      bool      `json:"read"`
}

type notifications struct {
	mu     sync.Mutex
	byUser map[string][]*Notification // newest first
	next   int
}

var seedNotes = []struct{ cat, title, body, href string }{
	{CatBilling, "Invoice paid", "Your Growth plan invoice was paid successfully.", "/subscriptions"},
	{CatBilling, "Payment failed", "We could not charge your card. Update your payment method.", "/subscriptions"},
	{CatSecurity, "New sign-in", "A new sign-in to your account was detected from Chrome on Windows.", "/settings?tab=security"},
	{CatSecurity, "Password changed", "Your password was changed. If this was not you, contact an administrator.", "/settings?tab=security"},
	{CatTeam, "New teammate", "A new member joined your workspace.", "/users"},
	{CatTeam, "Role updated", "A teammate's role was changed.", "/users"},
	{CatProduct, "Usage at 80%", "You have used 80% of this period's API calls.", "/subscriptions"},
	{CatProduct, "New: weekly digest", "Get a summary of key metrics in your inbox every Monday.", "/settings?tab=preferences"},
	{CatProduct, "Analytics update", "Plan breakdown charts now support custom date ranges.", "/analytics"},
}

func newNotifications() *notifications {
	return &notifications{byUser: map[string][]*Notification{}, next: 1}
}

// seedLocked creates a believable history the first time a user's inbox is opened.
func (n *notifications) seedLocked(userID string) []*Notification {
	h := fnv.New64a()
	_, _ = h.Write([]byte(userID))
	r := rand.New(rand.NewPCG(h.Sum64(), 7))
	now := time.Now().UTC()
	list := make([]*Notification, 0, 28)
	at := now.Add(-20 * time.Minute)
	for i := 0; i < 28; i++ {
		t := seedNotes[r.IntN(len(seedNotes))]
		list = append(list, &Notification{
			ID: fmt.Sprintf("n_%d", n.next), Category: t.cat, Title: t.title, Body: t.body, Href: t.href,
			CreatedAt: at, Read: i >= 6 || r.Float64() < 0.15, // the six newest are mostly unread
		})
		n.next++
		at = at.Add(-time.Duration(2+r.IntN(40)) * time.Hour)
	}
	n.byUser[userID] = list
	return list
}

func (n *notifications) listLocked(userID string) []*Notification {
	if l, ok := n.byUser[userID]; ok {
		return l
	}
	return n.seedLocked(userID)
}

// NotificationPage is one page of a user's inbox.
type NotificationPage struct {
	Items  []Notification
	Total  int // matching the filter
	Unread int // overall
}

func (s *Store) ListNotifications(userID string, unreadOnly bool, page, pageSize int) NotificationPage {
	n := s.notes
	n.mu.Lock()
	defer n.mu.Unlock()
	all := n.listLocked(userID)
	var out NotificationPage
	matching := make([]*Notification, 0, len(all))
	for _, x := range all {
		if !x.Read {
			out.Unread++
		}
		if !unreadOnly || !x.Read {
			matching = append(matching, x)
		}
	}
	out.Total = len(matching)
	from := (page - 1) * pageSize
	if from < len(matching) {
		to := min(from+pageSize, len(matching))
		for _, x := range matching[from:to] {
			out.Items = append(out.Items, *x)
		}
	}
	return out
}

func (s *Store) UnreadCount(userID string) int {
	n := s.notes
	n.mu.Lock()
	defer n.mu.Unlock()
	c := 0
	for _, x := range n.listLocked(userID) {
		if !x.Read {
			c++
		}
	}
	return c
}

func (s *Store) SetNotificationRead(userID, id string, read bool) (Notification, error) {
	n := s.notes
	n.mu.Lock()
	defer n.mu.Unlock()
	for _, x := range n.listLocked(userID) {
		if x.ID == id {
			x.Read = read
			return *x, nil
		}
	}
	return Notification{}, ErrNotFound
}

func (s *Store) MarkAllNotificationsRead(userID string) int {
	n := s.notes
	n.mu.Lock()
	defer n.mu.Unlock()
	c := 0
	for _, x := range n.listLocked(userID) {
		if !x.Read {
			x.Read = true
			c++
		}
	}
	return c
}

func (s *Store) DeleteNotification(userID, id string) error {
	n := s.notes
	n.mu.Lock()
	defer n.mu.Unlock()
	list := n.listLocked(userID)
	for i, x := range list {
		if x.ID == id {
			n.byUser[userID] = append(list[:i:i], list[i+1:]...)
			return nil
		}
	}
	return ErrNotFound
}

// ClearReadNotifications deletes every read notification and returns how many went.
func (s *Store) ClearReadNotifications(userID string) int {
	n := s.notes
	n.mu.Lock()
	defer n.mu.Unlock()
	list := n.listLocked(userID)
	keep := make([]*Notification, 0, len(list))
	for _, x := range list {
		if !x.Read {
			keep = append(keep, x)
		}
	}
	n.byUser[userID] = keep
	return len(list) - len(keep)
}

// Notify adds an unread notification, unless the user turned that category off.
func (s *Store) Notify(userID, category, title, body, href string) {
	if !s.Preferences(userID).wants(category) {
		return
	}
	n := s.notes
	n.mu.Lock()
	defer n.mu.Unlock()
	list := n.listLocked(userID)
	n.byUser[userID] = append([]*Notification{{
		ID: fmt.Sprintf("n_%d", n.next), Category: category, Title: title, Body: body, Href: href, CreatedAt: time.Now().UTC(),
	}}, list...)
	n.next++
}
