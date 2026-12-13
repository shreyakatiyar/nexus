// Package auth owns roles, permissions and token handling.
package auth

import (
	"fmt"
	"slices"
	"sync"
)

type Role string

const (
	RoleAdmin   Role = "admin"
	RoleManager Role = "manager"
	RoleViewer  Role = "viewer"
)

// Permissions use the "resource:action" form. The frontend mirrors this list in
// src/constants/permissions.js; the server is the source of truth and enforces it.
const (
	DashboardRead       = "dashboard:read"
	AnalyticsRead       = "analytics:read"
	UsersRead           = "users:read"
	UsersCreate         = "users:create"
	UsersUpdate         = "users:update"
	UsersDelete         = "users:delete"
	UsersAssignRole     = "users:assign-role"
	RolesRead           = "roles:read"
	RolesUpdate         = "roles:update"
	SubscriptionsRead   = "subscriptions:read"
	SubscriptionsManage = "subscriptions:manage"
	OrgRead             = "org:read"
	OrgUpdate           = "org:update"
	NotificationsRead   = "notifications:read"
	ProfileUpdate       = "profile:update"
)

var allPermissions = []string{
	DashboardRead, AnalyticsRead,
	UsersRead, UsersCreate, UsersUpdate, UsersDelete, UsersAssignRole,
	RolesRead, RolesUpdate,
	SubscriptionsRead, SubscriptionsManage,
	OrgRead, OrgUpdate,
	NotificationsRead, ProfileUpdate,
}

func defaultMatrix() map[Role][]string {
	return map[Role][]string{
		RoleAdmin: slices.Clone(allPermissions),
		RoleManager: {
			DashboardRead, AnalyticsRead,
			UsersRead, UsersCreate, UsersUpdate,
			SubscriptionsRead, OrgRead,
			NotificationsRead, ProfileUpdate,
		},
		RoleViewer: {
			DashboardRead, AnalyticsRead, UsersRead,
			NotificationsRead, ProfileUpdate,
		},
	}
}

// The matrix is editable at runtime (PATCH /roles/{role}), so reads and writes are guarded.
var (
	matrixMu        sync.RWMutex
	rolePermissions = defaultMatrix()
)

// ResetMatrix restores the default role matrix. server.New calls it so every server
// instance (and every test) starts from a known state.
func ResetMatrix() {
	matrixMu.Lock()
	defer matrixMu.Unlock()
	rolePermissions = defaultMatrix()
}

// PermissionInfo describes one permission for the roles UI.
type PermissionInfo struct {
	ID          string `json:"id"`
	Label       string `json:"label"`
	Description string `json:"description"`
	Group       string `json:"group"`
	// AdminOnly permissions can never be granted to another role (they would allow
	// privilege escalation, e.g. a manager editing their own role).
	AdminOnly bool `json:"adminOnly"`
	// Baseline permissions are held by every role and cannot be removed.
	Baseline bool `json:"baseline"`
	// Requires lists permissions that must be granted alongside this one.
	Requires []string `json:"requires"`
}

var catalog = []PermissionInfo{
	{ID: DashboardRead, Label: "View dashboard", Description: "See KPIs, charts and the activity feed.", Group: "Insights"},
	{ID: AnalyticsRead, Label: "View analytics", Description: "Explore revenue, growth and plan breakdowns.", Group: "Insights"},
	{ID: UsersRead, Label: "View users", Description: "Browse the user directory and profiles.", Group: "Users"},
	{ID: UsersCreate, Label: "Create users", Description: "Invite new team members.", Group: "Users", Requires: []string{UsersRead}},
	{ID: UsersUpdate, Label: "Edit users", Description: "Edit profiles and suspend or reactivate accounts.", Group: "Users", Requires: []string{UsersRead}},
	{ID: UsersDelete, Label: "Delete users", Description: "Permanently remove accounts.", Group: "Users", Requires: []string{UsersRead}},
	{ID: UsersAssignRole, Label: "Assign roles", Description: "Change which role a user holds.", Group: "Users", Requires: []string{UsersRead}},
	{ID: RolesRead, Label: "View roles", Description: "See the permission matrix.", Group: "Access"},
	{ID: RolesUpdate, Label: "Edit roles", Description: "Change what each role can do.", Group: "Access", AdminOnly: true, Requires: []string{RolesRead}},
	{ID: SubscriptionsRead, Label: "View subscriptions", Description: "See the plan, usage and invoices.", Group: "Billing"},
	{ID: SubscriptionsManage, Label: "Manage subscriptions", Description: "Change plan and payment settings.", Group: "Billing", Requires: []string{SubscriptionsRead}},
	{ID: OrgRead, Label: "View organization", Description: "See organization settings.", Group: "Organization"},
	{ID: OrgUpdate, Label: "Edit organization", Description: "Change organization settings.", Group: "Organization", Requires: []string{OrgRead}},
	{ID: NotificationsRead, Label: "Notifications", Description: "Receive and read notifications.", Group: "Personal", Baseline: true},
	{ID: ProfileUpdate, Label: "Edit own profile", Description: "Update your own profile and preferences.", Group: "Personal", Baseline: true},
}

func Catalog() []PermissionInfo { return slices.Clone(catalog) }

func infoFor(id string) (PermissionInfo, bool) {
	for _, p := range catalog {
		if p.ID == id {
			return p, true
		}
	}
	return PermissionInfo{}, false
}

func AllPermissions() []string { return slices.Clone(allPermissions) }

func Roles() []Role { return []Role{RoleAdmin, RoleManager, RoleViewer} }

func ValidRole(r Role) bool {
	matrixMu.RLock()
	defer matrixMu.RUnlock()
	_, ok := rolePermissions[r]
	return ok
}

// PermissionsFor returns a copy of the permissions granted to a role.
func PermissionsFor(r Role) []string {
	matrixMu.RLock()
	defer matrixMu.RUnlock()
	return slices.Clone(rolePermissions[r])
}

// Can reports whether the role holds the permission. Unknown roles hold nothing.
func Can(r Role, permission string) bool {
	matrixMu.RLock()
	defer matrixMu.RUnlock()
	return slices.Contains(rolePermissions[r], permission)
}

// ErrRoleLocked is returned when editing the admin role.
var ErrRoleLocked = fmt.Errorf("the admin role cannot be edited")

// SetPermissions replaces a role's permissions after validating the request.
// Problems are returned per field-style message so the handler can answer 422.
func SetPermissions(r Role, requested []string) ([]string, error) {
	if r == RoleAdmin {
		return nil, ErrRoleLocked
	}
	matrixMu.Lock()
	defer matrixMu.Unlock()
	if _, ok := rolePermissions[r]; !ok {
		return nil, fmt.Errorf("unknown role %q", r)
	}

	want := map[string]bool{}
	for _, id := range requested {
		info, ok := infoFor(id)
		if !ok {
			return nil, &ValidationErr{Msg: fmt.Sprintf("Unknown permission %q.", id)}
		}
		if info.AdminOnly {
			return nil, &ValidationErr{Msg: fmt.Sprintf("%q can only be held by admins.", info.Label)}
		}
		want[id] = true
	}
	for _, p := range catalog {
		if p.Baseline {
			want[p.ID] = true // always granted
		}
	}
	for id := range want {
		info, _ := infoFor(id)
		for _, dep := range info.Requires {
			if !want[dep] {
				dependency, _ := infoFor(dep)
				return nil, &ValidationErr{Msg: fmt.Sprintf("%q requires %q.", info.Label, dependency.Label)}
			}
		}
	}

	// Store in catalog order so responses are stable.
	next := make([]string, 0, len(want))
	for _, p := range catalog {
		if want[p.ID] {
			next = append(next, p.ID)
		}
	}
	rolePermissions[r] = next
	return slices.Clone(next), nil
}

// ValidationErr marks an invalid permission set (as opposed to a locked or unknown role).
type ValidationErr struct{ Msg string }

func (e *ValidationErr) Error() string { return e.Msg }
