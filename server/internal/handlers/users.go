package handlers

import (
	"errors"
	"math"
	"net/http"
	"net/mail"
	"slices"
	"strconv"
	"strings"
	"unicode/utf8"

	"nexus/server/internal/auth"
	"nexus/server/internal/httpx"
	"nexus/server/internal/middleware"
	"nexus/server/internal/store"
)

type Users struct {
	Store *store.Store
}

var rank = map[auth.Role]int{auth.RoleViewer: 1, auth.RoleManager: 2, auth.RoleAdmin: 3}

func forbid(w http.ResponseWriter, code, msg string) {
	httpx.Error(w, http.StatusForbidden, code, msg)
}

// canManage stops anyone from modifying an account that outranks them (a manager cannot
// edit or suspend an admin), and protects demo accounts and the caller's own account from
// destructive changes. It returns a machine code and message, or "" when allowed.
func canManage(actor middleware.Principal, target store.User, destructive bool) (string, string) {
	if rank[actor.Role] < rank[target.Role] {
		return "INSUFFICIENT_ROLE", "You cannot modify an account with a higher role than yours."
	}
	if destructive && target.Protected {
		return "PROTECTED_ACCOUNT", "This demo account is protected and cannot be changed this way."
	}
	if destructive && target.ID == actor.User.ID {
		return "SELF_ACTION", "You cannot do this to your own account."
	}
	return "", ""
}

func (h *Users) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	fields := map[string]string{}
	uq := store.UserQuery{Q: q.Get("q"), Role: q.Get("role"), Status: q.Get("status"), Department: q.Get("department"), Sort: "createdAt", Desc: true, Page: 1, PageSize: 20}

	if utf8.RuneCountInString(uq.Q) > 100 {
		fields["q"] = "Search is too long."
	}
	if uq.Role != "" && !auth.ValidRole(auth.Role(uq.Role)) {
		fields["role"] = "Unknown role."
	}
	if uq.Status != "" && !slices.Contains(store.UserStatuses, uq.Status) {
		fields["status"] = "Unknown status."
	}
	if uq.Department != "" && !slices.Contains(store.Departments, uq.Department) {
		fields["department"] = "Unknown department."
	}
	if v := q.Get("page"); v != "" {
		if n, err := strconv.Atoi(v); err != nil || n < 1 {
			fields["page"] = "Must be 1 or greater."
		} else {
			uq.Page = n
		}
	}
	if v := q.Get("pageSize"); v != "" {
		if n, err := strconv.Atoi(v); err != nil || n < 1 || n > 100 {
			fields["pageSize"] = "Must be between 1 and 100."
		} else {
			uq.PageSize = n
		}
	}
	if v := q.Get("sort"); v != "" {
		if !slices.Contains(store.SortableUserColumns, v) {
			fields["sort"] = "Cannot sort by this column."
		} else {
			uq.Sort, uq.Desc = v, false
		}
	}
	switch q.Get("order") {
	case "":
	case "asc":
		uq.Desc = false
	case "desc":
		uq.Desc = true
	default:
		fields["order"] = "Must be asc or desc."
	}
	if len(fields) > 0 {
		httpx.ValidationError(w, fields)
		return
	}

	items, total := h.Store.ListUsers(uq)
	httpx.JSON(w, http.StatusOK, map[string]any{
		"data": items,
		"meta": map[string]any{
			"page": uq.Page, "pageSize": uq.PageSize, "total": total,
			"totalPages": int(math.Ceil(float64(total) / float64(uq.PageSize))),
		},
	})
}

func (h *Users) Get(w http.ResponseWriter, r *http.Request) {
	u, ok := h.Store.FindByID(r.PathValue("id"))
	if !ok {
		httpx.Error(w, http.StatusNotFound, "NOT_FOUND", "User not found.")
		return
	}
	httpx.Data(w, http.StatusOK, u)
}

type userInput struct {
	Name       *string `json:"name"`
	Email      *string `json:"email"`
	Role       *string `json:"role"`
	Status     *string `json:"status"`
	Department *string `json:"department"`
}

// validate checks only the fields that are present; require demands name and email.
func (in userInput) validate(require bool) map[string]string {
	f := map[string]string{}
	if in.Name != nil {
		n := utf8.RuneCountInString(strings.TrimSpace(*in.Name))
		if n < 2 || n > 80 {
			f["name"] = "Name must be 2 to 80 characters."
		}
	} else if require {
		f["name"] = "Name is required."
	}
	if in.Email != nil {
		if a, err := mail.ParseAddress(*in.Email); err != nil || a.Address != strings.TrimSpace(*in.Email) || len(*in.Email) > 120 {
			f["email"] = "Enter a valid email address."
		}
	} else if require {
		f["email"] = "Email is required."
	}
	if in.Role != nil && !auth.ValidRole(auth.Role(*in.Role)) {
		f["role"] = "Unknown role."
	}
	if in.Status != nil && !slices.Contains(store.UserStatuses, *in.Status) {
		f["status"] = "Unknown status."
	}
	if in.Department != nil && !slices.Contains(store.Departments, *in.Department) {
		f["department"] = "Unknown department."
	}
	return f
}

func (h *Users) Create(w http.ResponseWriter, r *http.Request) {
	actor, _ := middleware.PrincipalFrom(r.Context())
	var in userInput
	if httpx.Decode(w, r, &in) != nil {
		return
	}
	if f := in.validate(true); len(f) > 0 {
		httpx.ValidationError(w, f)
		return
	}
	role := auth.RoleViewer
	if in.Role != nil {
		role = auth.Role(*in.Role)
	}
	if role != auth.RoleViewer && !auth.Can(actor.Role, auth.UsersAssignRole) {
		forbid(w, "FORBIDDEN", "You can only create Viewer accounts.")
		return
	}
	dept := store.Departments[0]
	if in.Department != nil {
		dept = *in.Department
	}
	status := "invited"
	if in.Status != nil {
		status = *in.Status
	}
	u, err := h.Store.CreateUser(store.User{
		Name: strings.TrimSpace(*in.Name), Email: strings.TrimSpace(*in.Email), Role: role, Status: status, Department: dept,
	})
	if errors.Is(err, store.ErrEmailTaken) {
		httpx.ValidationError(w, map[string]string{"email": "A user with this email already exists."})
		return
	}
	httpx.Data(w, http.StatusCreated, u)
}

func (h *Users) Update(w http.ResponseWriter, r *http.Request) {
	actor, _ := middleware.PrincipalFrom(r.Context())
	id := r.PathValue("id")
	target, ok := h.Store.FindByID(id)
	if !ok {
		httpx.Error(w, http.StatusNotFound, "NOT_FOUND", "User not found.")
		return
	}
	var in userInput
	if httpx.Decode(w, r, &in) != nil {
		return
	}
	if f := in.validate(false); len(f) > 0 {
		httpx.ValidationError(w, f)
		return
	}

	changesRole := in.Role != nil && auth.Role(*in.Role) != target.Role
	suspends := in.Status != nil && *in.Status == "suspended" && target.Status != "suspended"
	if code, msg := canManage(actor, target, changesRole || suspends); code != "" {
		forbid(w, code, msg)
		return
	}
	if changesRole && !auth.Can(actor.Role, auth.UsersAssignRole) {
		forbid(w, "FORBIDDEN", "You do not have permission to change roles.")
		return
	}

	patch := store.UserPatch{Name: in.Name, Email: in.Email, Status: in.Status, Department: in.Department}
	if in.Name != nil {
		t := strings.TrimSpace(*in.Name)
		patch.Name = &t
	}
	if in.Role != nil {
		rl := auth.Role(*in.Role)
		patch.Role = &rl
	}
	u, err := h.Store.UpdateUser(id, patch)
	switch {
	case errors.Is(err, store.ErrEmailTaken):
		httpx.ValidationError(w, map[string]string{"email": "A user with this email already exists."})
	case errors.Is(err, store.ErrNotFound):
		httpx.Error(w, http.StatusNotFound, "NOT_FOUND", "User not found.")
	default:
		httpx.Data(w, http.StatusOK, u)
	}
}

func (h *Users) Delete(w http.ResponseWriter, r *http.Request) {
	actor, _ := middleware.PrincipalFrom(r.Context())
	id := r.PathValue("id")
	target, ok := h.Store.FindByID(id)
	if !ok {
		httpx.Error(w, http.StatusNotFound, "NOT_FOUND", "User not found.")
		return
	}
	if code, msg := canManage(actor, target, true); code != "" {
		forbid(w, code, msg)
		return
	}
	_ = h.Store.DeleteUser(id)
	w.WriteHeader(http.StatusNoContent)
}

type bulkSkip struct {
	ID     string `json:"id"`
	Reason string `json:"reason"`
}

// Bulk applies one action to many users. Each action needs its own permission, and users
// that cannot be changed (protected, yourself, higher role, missing) are skipped and reported.
func (h *Users) Bulk(w http.ResponseWriter, r *http.Request) {
	actor, _ := middleware.PrincipalFrom(r.Context())
	var body struct {
		Action string   `json:"action"`
		IDs    []string `json:"ids"`
		Role   string   `json:"role"`
	}
	if httpx.Decode(w, r, &body) != nil {
		return
	}

	need := map[string]string{
		"delete": auth.UsersDelete, "activate": auth.UsersUpdate, "suspend": auth.UsersUpdate, "set-role": auth.UsersAssignRole,
	}[body.Action]
	if need == "" {
		httpx.ValidationError(w, map[string]string{"action": "Unknown action."})
		return
	}
	if !auth.Can(actor.Role, need) {
		forbid(w, "FORBIDDEN", "You do not have permission to perform this action.")
		return
	}
	if len(body.IDs) == 0 || len(body.IDs) > 200 {
		httpx.ValidationError(w, map[string]string{"ids": "Select between 1 and 200 users."})
		return
	}
	if body.Action == "set-role" && !auth.ValidRole(auth.Role(body.Role)) {
		httpx.ValidationError(w, map[string]string{"role": "Choose a valid role."})
		return
	}

	affected, skipped := 0, []bulkSkip{}
	for _, id := range slices.Compact(slices.Sorted(slices.Values(body.IDs))) {
		target, ok := h.Store.FindByID(id)
		if !ok {
			skipped = append(skipped, bulkSkip{id, "NOT_FOUND"})
			continue
		}
		if code, _ := canManage(actor, target, body.Action != "activate"); code != "" {
			skipped = append(skipped, bulkSkip{id, code})
			continue
		}
		switch body.Action {
		case "delete":
			_ = h.Store.DeleteUser(id)
		case "activate", "suspend":
			s := map[string]string{"activate": "active", "suspend": "suspended"}[body.Action]
			_, _ = h.Store.UpdateUser(id, store.UserPatch{Status: &s})
		case "set-role":
			rl := auth.Role(body.Role)
			_, _ = h.Store.UpdateUser(id, store.UserPatch{Role: &rl})
		}
		affected++
	}
	httpx.Data(w, http.StatusOK, map[string]any{"action": body.Action, "affected": affected, "skipped": skipped})
}
