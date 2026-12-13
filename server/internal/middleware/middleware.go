// Package middleware contains cross-cutting HTTP concerns.
package middleware

import (
	"context"
	"log"
	"math/rand/v2"
	"net/http"
	"strings"
	"time"

	"nexus/server/internal/auth"
	"nexus/server/internal/httpx"
	"nexus/server/internal/store"
)

type Middleware func(http.Handler) http.Handler

type ctxKey struct{}

// Principal is the authenticated caller, resolved from the access token and the store.
type Principal struct {
	User store.User
	Role auth.Role
}

// PrincipalFrom returns the caller attached by Authenticate.
func PrincipalFrom(ctx context.Context) (Principal, bool) {
	p, ok := ctx.Value(ctxKey{}).(Principal)
	return p, ok
}

// Chain applies middlewares so the first listed runs first.
func Chain(h http.Handler, mws ...Middleware) http.Handler {
	for i := len(mws) - 1; i >= 0; i-- {
		h = mws[i](h)
	}
	return h
}

// Authenticate verifies the bearer token and confirms the account still exists
// and is active, so suspending a user takes effect on their next request.
func Authenticate(tm *auth.TokenManager, st *store.Store) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			header := r.Header.Get("Authorization")
			token, ok := strings.CutPrefix(header, "Bearer ")
			if !ok || token == "" {
				httpx.Error(w, http.StatusUnauthorized, "UNAUTHENTICATED", "Authentication required.")
				return
			}
			claims, err := tm.ParseAccess(token)
			if err != nil {
				code, msg := "TOKEN_INVALID", "Invalid access token."
				if err == auth.ErrTokenExpired {
					code, msg = "TOKEN_EXPIRED", "Access token expired."
				}
				httpx.Error(w, http.StatusUnauthorized, code, msg)
				return
			}
			user, found := st.FindByID(claims.Subject)
			if !found || user.Status == "suspended" {
				httpx.Error(w, http.StatusUnauthorized, "ACCOUNT_UNAVAILABLE", "This account is no longer available.")
				return
			}
			// Role comes from the store, not the token, so role changes apply immediately.
			ctx := context.WithValue(r.Context(), ctxKey{}, Principal{User: user, Role: user.Role})
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// Require enforces a permission. It must run after Authenticate.
func Require(permission string) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			p, ok := PrincipalFrom(r.Context())
			if !ok {
				httpx.Error(w, http.StatusUnauthorized, "UNAUTHENTICATED", "Authentication required.")
				return
			}
			if !auth.Can(p.Role, permission) {
				httpx.Error(w, http.StatusForbidden, "FORBIDDEN", "You do not have permission to perform this action.")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// Latency simulates network delay so loading states are exercised.
func Latency(min, max time.Duration) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if max > 0 {
				d := min
				if max > min {
					d += time.Duration(rand.Int64N(int64(max - min)))
				}
				select {
				case <-time.After(d):
				case <-r.Context().Done():
					return
				}
			}
			next.ServeHTTP(w, r)
		})
	}
}

// CORS allows the configured web origin (the Vite proxy makes this optional in dev).
func CORS(origin string) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			h := w.Header()
			h.Set("Access-Control-Allow-Origin", origin)
			h.Set("Vary", "Origin")
			h.Set("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS")
			h.Set("Access-Control-Allow-Headers", "Authorization,Content-Type,X-Nexus-Chaos")
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (s *statusWriter) WriteHeader(code int) { s.status = code; s.ResponseWriter.WriteHeader(code) }

func Logger(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		sw := &statusWriter{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(sw, r)
		log.Printf("%s %s %d %s", r.Method, r.URL.Path, sw.status, time.Since(start).Round(time.Millisecond))
	})
}

func Recover(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if rec := recover(); rec != nil {
				log.Printf("panic: %v", rec)
				httpx.Error(w, http.StatusInternalServerError, "INTERNAL", "Unexpected server error.")
			}
		}()
		next.ServeHTTP(w, r)
	})
}
