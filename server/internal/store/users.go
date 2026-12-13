package store

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"sync"
	"time"

	"nexus/server/internal/auth"
)

var (
	ErrNotFound   = errors.New("user not found")
	ErrEmailTaken = errors.New("email already in use")
)

// UserQuery is a server-side page request: filters, one sort key, and paging.
type UserQuery struct {
	Q          string // substring of name or email
	Role       string
	Status     string
	Department string
	Sort       string // name | email | role | status | department | createdAt | lastActiveAt
	Desc       bool
	Page       int // 1-based
	PageSize   int
}

var SortableUserColumns = []string{"name", "email", "role", "status", "department", "createdAt", "lastActiveAt"}

func sortKey(u *User, col string) (string, time.Time) {
	switch col {
	case "name":
		return strings.ToLower(u.Name), time.Time{}
	case "email":
		return u.Email, time.Time{}
	case "role":
		return string(u.Role), time.Time{}
	case "status":
		return u.Status, time.Time{}
	case "department":
		return u.Department, time.Time{}
	case "lastActiveAt":
		if u.LastActiveAt == nil {
			return "", time.Time{}
		}
		return "", *u.LastActiveAt
	default:
		return "", u.CreatedAt
	}
}

// ListUsers filters, sorts and pages. It returns the page and the total matches.
func (s *Store) ListUsers(q UserQuery) ([]User, int) {
	needle := strings.ToLower(strings.TrimSpace(q.Q))

	s.mu.RLock()
	matches := make([]User, 0, 256)
	for _, u := range s.users {
		if q.Role != "" && string(u.Role) != q.Role ||
			q.Status != "" && u.Status != q.Status ||
			q.Department != "" && u.Department != q.Department {
			continue
		}
		if needle != "" && !strings.Contains(strings.ToLower(u.Name), needle) && !strings.Contains(u.Email, needle) {
			continue
		}
		matches = append(matches, *u)
	}
	s.mu.RUnlock()

	slices.SortFunc(matches, func(a, b User) int {
		as, at := sortKey(&a, q.Sort)
		bs, bt := sortKey(&b, q.Sort)
		c := strings.Compare(as, bs)
		if c == 0 {
			c = at.Compare(bt)
		}
		if c == 0 {
			c = strings.Compare(a.ID, b.ID) // stable tiebreak so pages never overlap
		}
		if q.Desc {
			c = -c
		}
		return c
	})

	total := len(matches)
	start := (q.Page - 1) * q.PageSize
	if start > total {
		start = total
	}
	end := min(start+q.PageSize, total)
	return matches[start:end], total
}

var idMu sync.Mutex
var nextID = 100000

func newID() string {
	idMu.Lock()
	defer idMu.Unlock()
	nextID++
	return fmt.Sprintf("u_%d", nextID)
}

func (s *Store) emailTakenLocked(email, exceptID string) bool {
	for _, u := range s.users {
		if u.ID != exceptID && strings.EqualFold(u.Email, email) {
			return true
		}
	}
	return false
}

// CreateUser adds a user. New accounts start as "invited" unless a status is given.
func (s *Store) CreateUser(u User) (User, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.emailTakenLocked(u.Email, "") {
		return User{}, ErrEmailTaken
	}
	u.ID = newID()
	u.Email = strings.ToLower(u.Email)
	u.CreatedAt = time.Now().UTC()
	if u.Status == "" {
		u.Status = "invited"
	}
	s.users[u.ID] = &u
	return u, nil
}

// UserPatch carries only the fields to change.
type UserPatch struct {
	Name       *string
	Email      *string
	Role       *auth.Role
	Status     *string
	Department *string
}

func (s *Store) UpdateUser(id string, p UserPatch) (User, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	u, ok := s.users[id]
	if !ok {
		return User{}, ErrNotFound
	}
	if p.Email != nil && !strings.EqualFold(*p.Email, u.Email) && s.emailTakenLocked(*p.Email, id) {
		return User{}, ErrEmailTaken
	}
	if p.Name != nil {
		u.Name = *p.Name
	}
	if p.Email != nil {
		u.Email = strings.ToLower(*p.Email)
	}
	if p.Role != nil {
		u.Role = *p.Role
	}
	if p.Status != nil {
		u.Status = *p.Status
	}
	if p.Department != nil {
		u.Department = *p.Department
	}
	return *u, nil
}

func (s *Store) DeleteUser(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.users[id]; !ok {
		return ErrNotFound
	}
	delete(s.users, id)
	return nil
}

// CountByRole returns how many accounts hold each role.
func (s *Store) CountByRole() map[auth.Role]int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := map[auth.Role]int{}
	for _, u := range s.users {
		out[u.Role]++
	}
	return out
}
