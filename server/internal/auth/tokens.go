package auth

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

var (
	ErrTokenExpired = errors.New("token expired")
	ErrTokenInvalid = errors.New("token invalid")
)

// Claims are embedded in the short-lived access token.
type Claims struct {
	Role  Role   `json:"role"`
	Email string `json:"email"`
	jwt.RegisteredClaims
}

type refreshEntry struct {
	userID  string
	expires time.Time
}

// TokenManager issues JWT access tokens and rotating opaque refresh tokens.
// Refresh tokens live in memory, so restarting the mock server ends all sessions.
type TokenManager struct {
	secret     []byte
	AccessTTL  time.Duration
	RefreshTTL time.Duration

	mu      sync.Mutex
	refresh map[string]refreshEntry
}

func NewTokenManager(secret string, accessTTL, refreshTTL time.Duration) *TokenManager {
	return &TokenManager{
		secret: []byte(secret), AccessTTL: accessTTL, RefreshTTL: refreshTTL,
		refresh: make(map[string]refreshEntry),
	}
}

func (m *TokenManager) IssueAccess(userID, email string, role Role) (string, time.Time, error) {
	now := time.Now()
	exp := now.Add(m.AccessTTL)
	claims := Claims{
		Role: role, Email: email,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject: userID, IssuedAt: jwt.NewNumericDate(now), ExpiresAt: jwt.NewNumericDate(exp), Issuer: "nexus-api",
		},
	}
	signed, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(m.secret)
	return signed, exp, err
}

func (m *TokenManager) ParseAccess(token string) (*Claims, error) {
	claims := &Claims{}
	_, err := jwt.ParseWithClaims(token, claims, func(*jwt.Token) (any, error) { return m.secret, nil },
		jwt.WithValidMethods([]string{"HS256"}), jwt.WithIssuer("nexus-api"), jwt.WithExpirationRequired())
	switch {
	case errors.Is(err, jwt.ErrTokenExpired):
		return nil, ErrTokenExpired
	case err != nil:
		return nil, ErrTokenInvalid
	}
	return claims, nil
}

func (m *TokenManager) NewRefresh(userID string) (string, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	tok := base64.RawURLEncoding.EncodeToString(buf)
	m.mu.Lock()
	defer m.mu.Unlock()
	m.refresh[tok] = refreshEntry{userID: userID, expires: time.Now().Add(m.RefreshTTL)}
	return tok, nil
}

// ConsumeRefresh validates and deletes the token (single use, i.e. rotation).
func (m *TokenManager) ConsumeRefresh(token string) (string, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	e, ok := m.refresh[token]
	if !ok {
		return "", false
	}
	delete(m.refresh, token)
	if time.Now().After(e.expires) {
		return "", false
	}
	return e.userID, true
}

func (m *TokenManager) RevokeRefresh(token string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.refresh, token)
}
