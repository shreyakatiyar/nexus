// Package store is the in-memory data layer. It is the only place handlers read
// or write data, so swapping it for a database later does not touch the handlers.
package store

import (
	"strings"
	"sync"
	"time"

	"golang.org/x/crypto/bcrypt"
	"nexus/server/internal/auth"
)

type User struct {
	ID           string     `json:"id"`
	Name         string     `json:"name"`
	Email        string     `json:"email"`
	Role         auth.Role  `json:"role"`
	Status       string     `json:"status"` // active | invited | suspended
	Department   string     `json:"department"`
	CreatedAt    time.Time  `json:"createdAt"`
	LastActiveAt *time.Time `json:"lastActiveAt"`
	// Protected accounts (the demo logins) cannot be deleted, suspended or demoted.
	Protected    bool   `json:"protected"`
	PasswordHash string `json:"-"`
}

type Store struct {
	mu    sync.RWMutex
	users map[string]*User

	// Read-only datasets, built once at startup.
	Analytics *Analytics
	Activity  []Activity

	// Mutable workspace state, each with its own lock.
	billing  *billing
	notes    *notifications
	settings *settings
}

// DemoPassword is shared by the seeded demo accounts.
const DemoPassword = "Password123!"

func New() *Store {
	s := &Store{users: make(map[string]*User), Analytics: NewAnalytics(), Activity: NewActivity(),
		billing: newBilling(), notes: newNotifications(), settings: newSettings()}
	// Low cost keeps tests and cold starts fast; this is mock data.
	hash, _ := bcrypt.GenerateFromPassword([]byte(DemoPassword), bcrypt.MinCost)
	demo := []User{
		{ID: "u_admin", Name: "Avery Admin", Email: "admin@nexus.dev", Role: auth.RoleAdmin},
		{ID: "u_manager", Name: "Morgan Manager", Email: "manager@nexus.dev", Role: auth.RoleManager},
		{ID: "u_viewer", Name: "Vic Viewer", Email: "viewer@nexus.dev", Role: auth.RoleViewer},
	}
	depts := [3]string{"Operations", "Sales", "Support"}
	for i := range demo {
		u := demo[i]
		u.Status = "active"
		u.Department = depts[i]
		u.Protected = true
		u.CreatedAt = time.Date(2025, 1, 6, 9, 0, 0, 0, time.UTC)
		last := time.Now().UTC().Add(-time.Duration(i+1) * time.Hour)
		u.LastActiveAt = &last
		u.PasswordHash = string(hash)
		s.users[u.ID] = &u
	}
	seedUsers(s, string(hash))
	return s
}

// FindByEmail is case-insensitive. The returned value is a copy.
func (s *Store) FindByEmail(email string) (User, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, u := range s.users {
		if strings.EqualFold(u.Email, email) {
			return *u, true
		}
	}
	return User{}, false
}

func (s *Store) FindByID(id string) (User, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	u, ok := s.users[id]
	if !ok {
		return User{}, false
	}
	return *u, true
}
