package handlers

import (
	"net/http"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
	"nexus/server/internal/auth"
	"nexus/server/internal/httpx"
	"nexus/server/internal/middleware"
	"nexus/server/internal/store"
)

type Auth struct {
	Store  *store.Store
	Tokens *auth.TokenManager
}

type sessionResponse struct {
	User         store.User `json:"user"`
	Permissions  []string   `json:"permissions"`
	AccessToken  string     `json:"accessToken"`
	RefreshToken string     `json:"refreshToken"`
	ExpiresAt    time.Time  `json:"expiresAt"`
}

func (h *Auth) issueSession(w http.ResponseWriter, u store.User) {
	access, exp, err := h.Tokens.IssueAccess(u.ID, u.Email, u.Role)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "INTERNAL", "Could not create session.")
		return
	}
	refresh, err := h.Tokens.NewRefresh(u.ID)
	if err != nil {
		httpx.Error(w, http.StatusInternalServerError, "INTERNAL", "Could not create session.")
		return
	}
	httpx.Data(w, http.StatusOK, sessionResponse{
		User: u, Permissions: auth.PermissionsFor(u.Role), AccessToken: access, RefreshToken: refresh, ExpiresAt: exp,
	})
}

func (h *Auth) Login(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if httpx.Decode(w, r, &body) != nil {
		return
	}
	fields := map[string]string{}
	if !strings.Contains(body.Email, "@") {
		fields["email"] = "Enter a valid email address."
	}
	if body.Password == "" {
		fields["password"] = "Password is required."
	}
	if len(fields) > 0 {
		httpx.ValidationError(w, fields)
		return
	}

	u, found := h.Store.FindByEmail(body.Email)
	// Same response for unknown email and wrong password to avoid account enumeration.
	if !found || bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(body.Password)) != nil {
		httpx.Error(w, http.StatusUnauthorized, "INVALID_CREDENTIALS", "Incorrect email or password.")
		return
	}
	if u.Status == "suspended" {
		httpx.Error(w, http.StatusForbidden, "ACCOUNT_SUSPENDED", "This account has been suspended. Contact your administrator.")
		return
	}
	h.issueSession(w, u)
}

func (h *Auth) Refresh(w http.ResponseWriter, r *http.Request) {
	var body struct {
		RefreshToken string `json:"refreshToken"`
	}
	if httpx.Decode(w, r, &body) != nil {
		return
	}
	userID, ok := h.Tokens.ConsumeRefresh(body.RefreshToken)
	if !ok {
		httpx.Error(w, http.StatusUnauthorized, "REFRESH_INVALID", "Session expired. Please sign in again.")
		return
	}
	u, found := h.Store.FindByID(userID)
	if !found || u.Status == "suspended" {
		httpx.Error(w, http.StatusUnauthorized, "ACCOUNT_UNAVAILABLE", "This account is no longer available.")
		return
	}
	h.issueSession(w, u)
}

func (h *Auth) Logout(w http.ResponseWriter, r *http.Request) {
	var body struct {
		RefreshToken string `json:"refreshToken"`
	}
	if httpx.Decode(w, r, &body) != nil {
		return
	}
	h.Tokens.RevokeRefresh(body.RefreshToken)
	w.WriteHeader(http.StatusNoContent)
}

func (h *Auth) Me(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	httpx.Data(w, http.StatusOK, map[string]any{"user": p.User, "permissions": auth.PermissionsFor(p.Role)})
}
