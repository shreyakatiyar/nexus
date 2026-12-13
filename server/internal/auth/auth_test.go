package auth

import (
	"slices"
	"testing"
	"time"
)

func TestDefaultMatrixMatchesDocumentedRoles(t *testing.T) {
	ResetMatrix()
	if len(PermissionsFor(RoleAdmin)) != len(AllPermissions()) {
		t.Error("admin must hold every permission")
	}
	if !Can(RoleManager, UsersCreate) || Can(RoleManager, UsersDelete) || Can(RoleManager, RolesUpdate) {
		t.Error("manager: create yes, delete no, roles:update no")
	}
	if !Can(RoleViewer, UsersRead) || Can(RoleViewer, UsersUpdate) {
		t.Error("viewer is read-only")
	}
	if Can(Role("ghost"), DashboardRead) {
		t.Error("unknown roles hold nothing")
	}
}

func TestPermissionsForReturnsACopy(t *testing.T) {
	ResetMatrix()
	p := PermissionsFor(RoleViewer)
	p[0] = "tampered"
	if PermissionsFor(RoleViewer)[0] == "tampered" {
		t.Error("callers must not be able to mutate the matrix")
	}
}

func TestSetPermissionsRules(t *testing.T) {
	cases := []struct {
		name    string
		role    Role
		perms   []string
		wantErr bool
	}{
		{"grant with its prerequisite", RoleViewer, []string{DashboardRead, UsersRead, UsersCreate}, false},
		{"missing prerequisite", RoleViewer, []string{UsersDelete}, true},
		{"unknown permission", RoleViewer, []string{"nope:read"}, true},
		{"admin-only permission", RoleManager, []string{RolesRead, RolesUpdate}, true},
		{"empty set keeps only baseline", RoleManager, []string{}, false},
		{"admin is locked", RoleAdmin, []string{DashboardRead}, true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			ResetMatrix()
			got, err := SetPermissions(tc.role, tc.perms)
			if (err != nil) != tc.wantErr {
				t.Fatalf("err=%v wantErr=%v", err, tc.wantErr)
			}
			if err == nil {
				for _, base := range []string{NotificationsRead, ProfileUpdate} {
					if !slices.Contains(got, base) {
						t.Errorf("baseline %s must always be granted", base)
					}
				}
			}
		})
	}
	ResetMatrix()
}

func TestResetMatrixRestoresDefaults(t *testing.T) {
	ResetMatrix()
	_, _ = SetPermissions(RoleViewer, []string{DashboardRead, UsersRead, UsersCreate})
	if !Can(RoleViewer, UsersCreate) {
		t.Fatal("setup failed")
	}
	ResetMatrix()
	if Can(RoleViewer, UsersCreate) {
		t.Error("reset should undo edits")
	}
}

func TestTokens(t *testing.T) {
	tm := NewTokenManager("secret", time.Minute, time.Hour)
	tok, _, err := tm.IssueAccess("u1", "a@b.io", RoleManager)
	if err != nil {
		t.Fatal(err)
	}
	claims, err := tm.ParseAccess(tok)
	if err != nil || claims.Subject != "u1" {
		t.Fatalf("parse: %v %+v", err, claims)
	}
	if _, err := NewTokenManager("other-secret", time.Minute, time.Hour).ParseAccess(tok); err != ErrTokenInvalid {
		t.Errorf("a token signed with another secret must be invalid, got %v", err)
	}
	if _, err := tm.ParseAccess("garbage"); err != ErrTokenInvalid {
		t.Errorf("garbage must be invalid, got %v", err)
	}
	short := NewTokenManager("secret", -time.Second, time.Hour)
	old, _, _ := short.IssueAccess("u1", "a@b.io", RoleViewer)
	if _, err := tm.ParseAccess(old); err != ErrTokenExpired {
		t.Errorf("expired token should say so, got %v", err)
	}
}

func TestRefreshTokensAreSingleUse(t *testing.T) {
	tm := NewTokenManager("secret", time.Minute, time.Hour)
	r, _ := tm.NewRefresh("u1")
	if id, ok := tm.ConsumeRefresh(r); !ok || id != "u1" {
		t.Fatal("first use should succeed")
	}
	if _, ok := tm.ConsumeRefresh(r); ok {
		t.Error("a refresh token must not work twice")
	}
	r2, _ := tm.NewRefresh("u1")
	tm.RevokeRefresh(r2)
	if _, ok := tm.ConsumeRefresh(r2); ok {
		t.Error("revoked tokens must not work")
	}
	expired := NewTokenManager("secret", time.Minute, -time.Second)
	r3, _ := expired.NewRefresh("u1")
	if _, ok := expired.ConsumeRefresh(r3); ok {
		t.Error("expired refresh tokens must not work")
	}
}
