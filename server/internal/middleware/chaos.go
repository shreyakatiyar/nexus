package middleware

import (
	"encoding/json"
	"math/rand/v2"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"nexus/server/internal/httpx"
)

// ChaosConfig describes injected failures, so retry, rollback and error UI can be
// exercised on demand. It is changed at runtime through PUT /api/v1/dev/chaos.
type ChaosConfig struct {
	// FailureRate is the probability (0..1) that an affected request fails.
	FailureRate float64 `json:"failureRate"`
	// Status is the injected HTTP status: 500, 503 or 429.
	Status int `json:"status"`
	// Scope is "writes" (POST/PATCH/PUT/DELETE only) or "all".
	Scope string `json:"scope"`
	// ExtraLatencyMs is added to every affected request, failing or not.
	ExtraLatencyMs int `json:"extraLatencyMs"`
}

var defaultChaos = ChaosConfig{Status: http.StatusServiceUnavailable, Scope: "writes"}

type Chaos struct {
	mu  sync.RWMutex
	cfg ChaosConfig
}

func NewChaos() *Chaos { return &Chaos{cfg: defaultChaos} }

func (c *Chaos) Get() ChaosConfig { c.mu.RLock(); defer c.mu.RUnlock(); return c.cfg }

func (c *Chaos) Set(cfg ChaosConfig) { c.mu.Lock(); c.cfg = cfg; c.mu.Unlock() }

// Validate returns a message for the first invalid field, or "".
func (cfg ChaosConfig) Validate() (field, msg string) {
	switch {
	case cfg.FailureRate < 0 || cfg.FailureRate > 1:
		return "failureRate", "Must be between 0 and 1."
	case cfg.Status != 500 && cfg.Status != 503 && cfg.Status != 429:
		return "status", "Must be 500, 503 or 429."
	case cfg.Scope != "writes" && cfg.Scope != "all":
		return "scope", "Must be writes or all."
	case cfg.ExtraLatencyMs < 0 || cfg.ExtraLatencyMs > 10000:
		return "extraLatencyMs", "Must be between 0 and 10000."
	}
	return "", ""
}

func isWrite(m string) bool {
	return m != http.MethodGet && m != http.MethodHead && m != http.MethodOptions
}

// Middleware injects failures. Auth, health and the chaos endpoint itself are exempt so a
// broken API can still be fixed. A request may also force a failure deterministically with
// the header `X-Nexus-Chaos: <status>` (used by tests and demos).
func (c *Chaos) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := r.URL.Path
		if r.Method == http.MethodOptions || strings.HasPrefix(p, "/api/v1/auth/") ||
			strings.HasPrefix(p, "/api/v1/dev/") || p == "/api/v1/health" {
			next.ServeHTTP(w, r)
			return
		}

		if forced, err := strconv.Atoi(r.Header.Get("X-Nexus-Chaos")); err == nil && forced >= 400 && forced < 600 {
			fail(w, forced)
			return
		}

		cfg := c.Get()
		if cfg.FailureRate == 0 && cfg.ExtraLatencyMs == 0 {
			next.ServeHTTP(w, r)
			return
		}
		if cfg.Scope == "writes" && !isWrite(r.Method) {
			next.ServeHTTP(w, r)
			return
		}
		if cfg.ExtraLatencyMs > 0 {
			select {
			case <-time.After(time.Duration(cfg.ExtraLatencyMs) * time.Millisecond):
			case <-r.Context().Done():
				return
			}
		}
		if cfg.FailureRate > 0 && rand.Float64() < cfg.FailureRate {
			fail(w, cfg.Status)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func fail(w http.ResponseWriter, status int) {
	code, msg := "INJECTED_FAILURE", "Injected server failure (chaos mode)."
	switch status {
	case http.StatusTooManyRequests:
		w.Header().Set("Retry-After", "1")
		code, msg = "RATE_LIMITED", "Too many requests. Please slow down."
	case http.StatusServiceUnavailable:
		code, msg = "UNAVAILABLE", "The service is temporarily unavailable."
	}
	httpx.Error(w, status, code, msg)
}

// Handlers returns GET and PUT handlers for the runtime configuration.
func (c *Chaos) Handlers() (get, put http.HandlerFunc) {
	get = func(w http.ResponseWriter, _ *http.Request) { httpx.Data(w, http.StatusOK, c.Get()) }
	put = func(w http.ResponseWriter, r *http.Request) {
		cfg := c.Get()
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&cfg); err != nil {
			httpx.Error(w, http.StatusBadRequest, "BAD_REQUEST", "Malformed request body.")
			return
		}
		if field, msg := cfg.Validate(); field != "" {
			httpx.ValidationError(w, map[string]string{field: msg})
			return
		}
		c.Set(cfg)
		httpx.Data(w, http.StatusOK, cfg)
	}
	return
}
