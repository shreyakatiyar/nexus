// Package server wires routes, middleware and dependencies together.
package server

import (
	"net/http"
	"time"

	"nexus/server/internal/auth"
	"nexus/server/internal/handlers"
	"nexus/server/internal/httpx"
	"nexus/server/internal/middleware"
	"nexus/server/internal/store"
)

type Config struct {
	JWTSecret  string
	WebOrigin  string
	MinLatency time.Duration
	MaxLatency time.Duration
	AccessTTL  time.Duration
	RefreshTTL time.Duration
}

// New builds the full HTTP handler. Tests call it directly with zero latency.
func New(cfg Config) http.Handler {
	auth.ResetMatrix() // every server instance starts from the default role matrix
	st := store.New()
	tokens := auth.NewTokenManager(cfg.JWTSecret, cfg.AccessTTL, cfg.RefreshTTL)
	authH := &handlers.Auth{Store: st, Tokens: tokens}
	analyticsH := &handlers.Analytics{Store: st}
	usersH := &handlers.Users{Store: st}
	rolesH := &handlers.Roles{Store: st}
	subH := &handlers.Subscription{Store: st}
	notesH := &handlers.Notifications{Store: st}
	setH := &handlers.Settings{Store: st}
	chaos := middleware.NewChaos()

	authn := middleware.Authenticate(tokens, st)
	// guard = authenticate, then check the permission.
	guard := func(permission string, h http.HandlerFunc) http.Handler {
		return middleware.Chain(h, authn, middleware.Require(permission))
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/health", func(w http.ResponseWriter, _ *http.Request) {
		httpx.Data(w, http.StatusOK, map[string]any{"status": "ok", "time": time.Now().UTC()})
	})

	mux.HandleFunc("POST /api/v1/auth/login", authH.Login)
	mux.HandleFunc("POST /api/v1/auth/refresh", authH.Refresh)
	mux.HandleFunc("POST /api/v1/auth/logout", authH.Logout)
	mux.Handle("GET /api/v1/auth/me", middleware.Chain(http.HandlerFunc(authH.Me), authn))

	mux.Handle("GET /api/v1/dashboard/summary", guard(auth.DashboardRead, analyticsH.Summary))
	mux.Handle("GET /api/v1/dashboard/activity", guard(auth.DashboardRead, analyticsH.Activity))
	mux.Handle("GET /api/v1/analytics/revenue", guard(auth.AnalyticsRead, analyticsH.Revenue))
	mux.Handle("GET /api/v1/analytics/user-growth", guard(auth.AnalyticsRead, analyticsH.UserGrowth))
	mux.Handle("GET /api/v1/analytics/subscriptions", guard(auth.AnalyticsRead, analyticsH.Subscriptions))

	mux.Handle("GET /api/v1/users", guard(auth.UsersRead, usersH.List))
	mux.Handle("POST /api/v1/users", guard(auth.UsersCreate, usersH.Create))
	// Bulk checks a different permission per action inside the handler.
	mux.Handle("POST /api/v1/users/bulk", middleware.Chain(http.HandlerFunc(usersH.Bulk), authn))
	mux.Handle("GET /api/v1/users/{id}", guard(auth.UsersRead, usersH.Get))
	mux.Handle("PATCH /api/v1/users/{id}", guard(auth.UsersUpdate, usersH.Update))
	mux.Handle("DELETE /api/v1/users/{id}", guard(auth.UsersDelete, usersH.Delete))

	mux.Handle("GET /api/v1/roles", guard(auth.RolesRead, rolesH.List))
	mux.Handle("PATCH /api/v1/roles/{role}", guard(auth.RolesUpdate, rolesH.Update))

	mux.Handle("GET /api/v1/subscription", guard(auth.SubscriptionsRead, subH.Get))
	mux.Handle("GET /api/v1/subscription/invoices", guard(auth.SubscriptionsRead, subH.Invoices))
	mux.Handle("PUT /api/v1/subscription/plan", guard(auth.SubscriptionsManage, subH.ChangePlan))
	mux.Handle("POST /api/v1/subscription/cancel", guard(auth.SubscriptionsManage, subH.Cancel))
	mux.Handle("POST /api/v1/subscription/resume", guard(auth.SubscriptionsManage, subH.Resume))

	// Notifications belong to the caller; the permission only gates the feature.
	mux.Handle("GET /api/v1/notifications", guard(auth.NotificationsRead, notesH.List))
	mux.Handle("GET /api/v1/notifications/unread-count", guard(auth.NotificationsRead, notesH.UnreadCount))
	mux.Handle("POST /api/v1/notifications/read-all", guard(auth.NotificationsRead, notesH.ReadAll))
	mux.Handle("POST /api/v1/notifications/clear-read", guard(auth.NotificationsRead, notesH.ClearRead))
	mux.Handle("PATCH /api/v1/notifications/{id}", guard(auth.NotificationsRead, notesH.SetRead))
	mux.Handle("DELETE /api/v1/notifications/{id}", guard(auth.NotificationsRead, notesH.Delete))

	// The caller's own profile, preferences and password.
	mux.Handle("GET /api/v1/me/profile", middleware.Chain(http.HandlerFunc(setH.GetProfile), authn))
	mux.Handle("PATCH /api/v1/me/profile", guard(auth.ProfileUpdate, setH.UpdateProfile))
	mux.Handle("GET /api/v1/me/preferences", middleware.Chain(http.HandlerFunc(setH.GetPreferences), authn))
	mux.Handle("PUT /api/v1/me/preferences", guard(auth.ProfileUpdate, setH.UpdatePreferences))
	mux.Handle("POST /api/v1/me/password", guard(auth.ProfileUpdate, setH.ChangePassword))

	mux.Handle("GET /api/v1/org", guard(auth.OrgRead, setH.GetOrg))
	mux.Handle("PATCH /api/v1/org", guard(auth.OrgUpdate, setH.UpdateOrg))

	// Failure injection (dev tooling). Only roles:update holders (admins) may change it.
	chaosGet, chaosPut := chaos.Handlers()
	mux.Handle("GET /api/v1/dev/chaos", guard(auth.RolesUpdate, chaosGet))
	mux.Handle("PUT /api/v1/dev/chaos", guard(auth.RolesUpdate, chaosPut))

	mux.HandleFunc("/api/", func(w http.ResponseWriter, _ *http.Request) {
		httpx.Error(w, http.StatusNotFound, "NOT_FOUND", "Resource not found.")
	})

	return middleware.Chain(mux,
		middleware.Recover,
		middleware.Logger,
		middleware.CORS(cfg.WebOrigin),
		middleware.Latency(cfg.MinLatency, cfg.MaxLatency),
		chaos.Middleware,
	)
}
