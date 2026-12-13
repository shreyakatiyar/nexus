// Command api runs the Nexus mock REST API.
package main

import (
	"log"
	"net/http"
	"os"
	"strconv"
	"time"

	"nexus/server/internal/server"
)

func main() {
	secret := envOr("JWT_SECRET", "")
	if secret == "" {
		secret = "nexus-dev-secret-change-me"
		log.Println("JWT_SECRET not set; using an insecure development secret")
	}

	handler := server.New(server.Config{
		JWTSecret:  secret,
		WebOrigin:  envOr("WEB_ORIGIN", "http://localhost:5173"),
		MinLatency: time.Duration(envInt("LATENCY_MIN_MS", 150)) * time.Millisecond,
		MaxLatency: time.Duration(envInt("LATENCY_MAX_MS", 450)) * time.Millisecond,
		AccessTTL:  time.Duration(envInt("ACCESS_TTL_SECONDS", 15*60)) * time.Second,
		RefreshTTL: 7 * 24 * time.Hour,
	})

	addr := ":" + envOr("PORT", "8080")
	srv := &http.Server{Addr: addr, Handler: handler, ReadHeaderTimeout: 5 * time.Second}
	log.Printf("Nexus API listening on %s", addr)
	log.Fatal(srv.ListenAndServe())
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func envInt(key string, fallback int) int {
	if n, err := strconv.Atoi(os.Getenv(key)); err == nil {
		return n
	}
	return fallback
}
