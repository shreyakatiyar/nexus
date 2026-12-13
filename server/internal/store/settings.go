package store

import (
	"sync"
	"time"
)

// Timezones offered in settings (a fixed list keeps validation independent of the OS tz database).
var Timezones = []string{"UTC", "America/Los_Angeles", "America/New_York", "America/Sao_Paulo", "Europe/London", "Europe/Berlin", "Africa/Lagos", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney"}

type Org struct {
	Name         string    `json:"name"`
	Website      string    `json:"website"`
	BillingEmail string    `json:"billingEmail"`
	Timezone     string    `json:"timezone"`
	DefaultRole  string    `json:"defaultRole"` // role suggested for newly invited users
	UpdatedAt    time.Time `json:"updatedAt"`
}

type Profile struct {
	Title    string `json:"title"`
	Bio      string `json:"bio"`
	Timezone string `json:"timezone"`
}

type NotificationPrefs struct {
	Billing  bool `json:"billing"`
	Security bool `json:"security"`
	Team     bool `json:"team"`
	Product  bool `json:"product"`
	Digest   bool `json:"weeklyDigest"`
}

type Prefs struct {
	Notifications NotificationPrefs `json:"notifications"`
}

func (p Prefs) wants(category string) bool {
	switch category {
	case CatBilling:
		return p.Notifications.Billing
	case CatSecurity:
		return p.Notifications.Security
	case CatTeam:
		return p.Notifications.Team
	case CatProduct:
		return p.Notifications.Product
	}
	return true
}

type settings struct {
	mu       sync.RWMutex
	org      Org
	profiles map[string]Profile
	prefs    map[string]Prefs
}

func newSettings() *settings {
	return &settings{
		org: Org{Name: "Nexus Demo Co.", Website: "https://nexus.example.com", BillingEmail: "billing@nexus.dev",
			Timezone: "UTC", DefaultRole: "viewer", UpdatedAt: time.Now().UTC()},
		profiles: map[string]Profile{},
		prefs:    map[string]Prefs{},
	}
}

func defaultPrefs() Prefs {
	return Prefs{Notifications: NotificationPrefs{Billing: true, Security: true, Team: true, Product: false, Digest: true}}
}

func (s *Store) Org() Org {
	s.settings.mu.RLock()
	defer s.settings.mu.RUnlock()
	return s.settings.org
}

func (s *Store) UpdateOrg(o Org) Org {
	s.settings.mu.Lock()
	defer s.settings.mu.Unlock()
	o.UpdatedAt = time.Now().UTC()
	s.settings.org = o
	return o
}

func (s *Store) Profile(userID string) Profile {
	s.settings.mu.RLock()
	defer s.settings.mu.RUnlock()
	if p, ok := s.settings.profiles[userID]; ok {
		return p
	}
	return Profile{Timezone: "UTC"}
}

func (s *Store) SetProfile(userID string, p Profile) {
	s.settings.mu.Lock()
	defer s.settings.mu.Unlock()
	s.settings.profiles[userID] = p
}

func (s *Store) Preferences(userID string) Prefs {
	s.settings.mu.RLock()
	defer s.settings.mu.RUnlock()
	if p, ok := s.settings.prefs[userID]; ok {
		return p
	}
	return defaultPrefs()
}

func (s *Store) SetPreferences(userID string, p Prefs) {
	s.settings.mu.Lock()
	defer s.settings.mu.Unlock()
	s.settings.prefs[userID] = p
}

// SetPasswordHash replaces a user's password hash.
func (s *Store) SetPasswordHash(id, hash string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	u, ok := s.users[id]
	if !ok {
		return ErrNotFound
	}
	u.PasswordHash = hash
	return nil
}
