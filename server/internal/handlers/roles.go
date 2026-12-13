package handlers

import (
	"errors"
	"net/http"

	"nexus/server/internal/auth"
	"nexus/server/internal/httpx"
	"nexus/server/internal/store"
)

type Roles struct{ Store *store.Store }

type roleView struct {
	Role        auth.Role `json:"role"`
	Description string    `json:"description"`
	Permissions []string  `json:"permissions"`
	UserCount   int       `json:"userCount"`
	// Locked roles cannot be edited (admin must always be able to administer the system).
	Locked bool `json:"locked"`
}

var roleDescriptions = map[auth.Role]string{
	auth.RoleAdmin:   "Full access to everything, including roles and billing.",
	auth.RoleManager: "Manages team members and sees business data.",
	auth.RoleViewer:  "Read-only access to dashboards, analytics and the user directory.",
}

func (h *Roles) view(r auth.Role, counts map[auth.Role]int) roleView {
	return roleView{
		Role: r, Description: roleDescriptions[r], Permissions: auth.PermissionsFor(r),
		UserCount: counts[r], Locked: r == auth.RoleAdmin,
	}
}

// List returns the permission matrix and the catalog describing each permission.
func (h *Roles) List(w http.ResponseWriter, _ *http.Request) {
	counts := h.Store.CountByRole()
	roles := make([]roleView, 0, 3)
	for _, r := range auth.Roles() {
		roles = append(roles, h.view(r, counts))
	}
	httpx.Data(w, http.StatusOK, map[string]any{"roles": roles, "permissions": auth.Catalog()})
}

// Update replaces the permissions of one role. Guarded by roles:update (admin only).
func (h *Roles) Update(w http.ResponseWriter, r *http.Request) {
	role := auth.Role(r.PathValue("role"))
	if !auth.ValidRole(role) {
		httpx.Error(w, http.StatusNotFound, "NOT_FOUND", "Role not found.")
		return
	}
	var body struct {
		Permissions []string `json:"permissions"`
	}
	if httpx.Decode(w, r, &body) != nil {
		return
	}
	if body.Permissions == nil {
		httpx.ValidationError(w, map[string]string{"permissions": "Permissions are required."})
		return
	}
	if _, err := auth.SetPermissions(role, body.Permissions); err != nil {
		var ve *auth.ValidationErr
		switch {
		case errors.Is(err, auth.ErrRoleLocked):
			httpx.Error(w, http.StatusForbidden, "ROLE_LOCKED", "The admin role cannot be edited.")
		case errors.As(err, &ve):
			httpx.ValidationError(w, map[string]string{"permissions": ve.Msg})
		default:
			httpx.Error(w, http.StatusBadRequest, "BAD_REQUEST", err.Error())
		}
		return
	}
	httpx.Data(w, http.StatusOK, h.view(role, h.Store.CountByRole()))
}
