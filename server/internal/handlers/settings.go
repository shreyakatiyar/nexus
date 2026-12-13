package handlers

import (
	"net/http"
	"net/mail"
	"net/url"
	"slices"
	"strings"
	"unicode/utf8"

	"golang.org/x/crypto/bcrypt"
	"nexus/server/internal/httpx"
	"nexus/server/internal/middleware"
	"nexus/server/internal/store"
)

type Settings struct{ Store *store.Store }

type profileView struct {
	store.User
	store.Profile
}

func (h *Settings) profile(u store.User) profileView {
	return profileView{User: u, Profile: h.Store.Profile(u.ID)}
}

func (h *Settings) GetProfile(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	httpx.Data(w, http.StatusOK, h.profile(p.User))
}

// UpdateProfile edits the caller's own name, title, bio and timezone. Email and role are not editable here.
func (h *Settings) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	var in struct {
		Name     *string `json:"name"`
		Title    *string `json:"title"`
		Bio      *string `json:"bio"`
		Timezone *string `json:"timezone"`
	}
	if httpx.Decode(w, r, &in) != nil {
		return
	}
	f := map[string]string{}
	if in.Name != nil {
		if n := utf8.RuneCountInString(strings.TrimSpace(*in.Name)); n < 2 || n > 80 {
			f["name"] = "Name must be 2 to 80 characters."
		}
	}
	if in.Title != nil && utf8.RuneCountInString(*in.Title) > 80 {
		f["title"] = "Job title is too long (80 characters max)."
	}
	if in.Bio != nil && utf8.RuneCountInString(*in.Bio) > 280 {
		f["bio"] = "Bio is too long (280 characters max)."
	}
	if in.Timezone != nil && !slices.Contains(store.Timezones, *in.Timezone) {
		f["timezone"] = "Unknown timezone."
	}
	if len(f) > 0 {
		httpx.ValidationError(w, f)
		return
	}
	user := p.User
	if in.Name != nil {
		name := strings.TrimSpace(*in.Name)
		u, err := h.Store.UpdateUser(p.User.ID, store.UserPatch{Name: &name})
		if err != nil {
			httpx.Error(w, http.StatusNotFound, "NOT_FOUND", "Account not found.")
			return
		}
		user = u
	}
	prof := h.Store.Profile(p.User.ID)
	if in.Title != nil {
		prof.Title = strings.TrimSpace(*in.Title)
	}
	if in.Bio != nil {
		prof.Bio = strings.TrimSpace(*in.Bio)
	}
	if in.Timezone != nil {
		prof.Timezone = *in.Timezone
	}
	h.Store.SetProfile(p.User.ID, prof)
	httpx.Data(w, http.StatusOK, profileView{User: user, Profile: prof})
}

func (h *Settings) GetPreferences(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	httpx.Data(w, http.StatusOK, h.Store.Preferences(p.User.ID))
}

func (h *Settings) UpdatePreferences(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	var in store.Prefs
	if httpx.Decode(w, r, &in) != nil {
		return
	}
	// Security alerts cannot be switched off: they exist to warn about account compromise.
	if !in.Notifications.Security {
		httpx.ValidationError(w, map[string]string{"notifications.security": "Security alerts cannot be turned off."})
		return
	}
	h.Store.SetPreferences(p.User.ID, in)
	httpx.Data(w, http.StatusOK, in)
}

func (h *Settings) ChangePassword(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	var in struct {
		CurrentPassword string `json:"currentPassword"`
		NewPassword     string `json:"newPassword"`
	}
	if httpx.Decode(w, r, &in) != nil {
		return
	}
	if p.User.Protected {
		httpx.Error(w, http.StatusForbidden, "PROTECTED_ACCOUNT", "Demo accounts keep their shared password so the demo stays usable.")
		return
	}
	f := map[string]string{}
	if len(in.NewPassword) < 10 {
		f["newPassword"] = "Use at least 10 characters."
	} else if in.NewPassword == in.CurrentPassword {
		f["newPassword"] = "Choose a password you have not used here."
	}
	if in.CurrentPassword == "" {
		f["currentPassword"] = "Current password is required."
	}
	if len(f) > 0 {
		httpx.ValidationError(w, f)
		return
	}
	full, _ := h.Store.FindByID(p.User.ID)
	if bcrypt.CompareHashAndPassword([]byte(full.PasswordHash), []byte(in.CurrentPassword)) != nil {
		httpx.ValidationError(w, map[string]string{"currentPassword": "Current password is incorrect."})
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(in.NewPassword), bcrypt.MinCost)
	if err != nil || h.Store.SetPasswordHash(p.User.ID, string(hash)) != nil {
		httpx.Error(w, http.StatusInternalServerError, "INTERNAL", "Could not change password.")
		return
	}
	h.Store.Notify(p.User.ID, store.CatSecurity, "Password changed", "Your password was changed just now.", "/settings?tab=security")
	w.WriteHeader(http.StatusNoContent)
}

func (h *Settings) GetOrg(w http.ResponseWriter, _ *http.Request) {
	httpx.Data(w, http.StatusOK, h.Store.Org())
}

func (h *Settings) UpdateOrg(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Name         *string `json:"name"`
		Website      *string `json:"website"`
		BillingEmail *string `json:"billingEmail"`
		Timezone     *string `json:"timezone"`
		DefaultRole  *string `json:"defaultRole"`
	}
	if httpx.Decode(w, r, &in) != nil {
		return
	}
	o := h.Store.Org()
	f := map[string]string{}
	if in.Name != nil {
		if n := utf8.RuneCountInString(strings.TrimSpace(*in.Name)); n < 2 || n > 60 {
			f["name"] = "Name must be 2 to 60 characters."
		} else {
			o.Name = strings.TrimSpace(*in.Name)
		}
	}
	if in.Website != nil {
		site := strings.TrimSpace(*in.Website)
		if u, err := url.Parse(site); site != "" && (err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "") {
			f["website"] = "Enter a full URL starting with http:// or https://."
		} else {
			o.Website = site
		}
	}
	if in.BillingEmail != nil {
		if a, err := mail.ParseAddress(*in.BillingEmail); err != nil || a.Address != strings.TrimSpace(*in.BillingEmail) {
			f["billingEmail"] = "Enter a valid email address."
		} else {
			o.BillingEmail = a.Address
		}
	}
	if in.Timezone != nil {
		if !slices.Contains(store.Timezones, *in.Timezone) {
			f["timezone"] = "Unknown timezone."
		} else {
			o.Timezone = *in.Timezone
		}
	}
	if in.DefaultRole != nil {
		if *in.DefaultRole != "viewer" && *in.DefaultRole != "manager" {
			f["defaultRole"] = "Must be viewer or manager."
		} else {
			o.DefaultRole = *in.DefaultRole
		}
	}
	if len(f) > 0 {
		httpx.ValidationError(w, f)
		return
	}
	httpx.Data(w, http.StatusOK, h.Store.UpdateOrg(o))
}
