package httpx

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestEnvelopes(t *testing.T) {
	rec := httptest.NewRecorder()
	Data(rec, 201, map[string]int{"n": 1})
	if rec.Code != 201 || rec.Header().Get("Content-Type") != "application/json" || strings.TrimSpace(rec.Body.String()) != `{"data":{"n":1}}` {
		t.Errorf("data envelope: %d %s", rec.Code, rec.Body)
	}
	rec = httptest.NewRecorder()
	ValidationError(rec, map[string]string{"email": "bad"})
	var body struct {
		Error struct {
			Code   string
			Fields map[string]string
		}
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &body)
	if rec.Code != 422 || body.Error.Code != "VALIDATION_ERROR" || body.Error.Fields["email"] != "bad" {
		t.Errorf("validation envelope: %d %s", rec.Code, rec.Body)
	}
}

func TestDecodeRejectsBadBodies(t *testing.T) {
	type in struct{ Name string }
	try := func(body string) (int, in) {
		rec := httptest.NewRecorder()
		req := httptest.NewRequest("POST", "/", strings.NewReader(body))
		var v in
		if Decode(rec, req, &v) != nil {
			return rec.Code, v
		}
		return 0, v
	}
	if code, v := try(`{"name":"ok"}`); code != 0 || v.Name != "ok" {
		t.Errorf("valid body: %d %+v", code, v)
	}
	for name, body := range map[string]string{"malformed": `{`, "unknown field": `{"name":"a","extra":1}`, "wrong type": `{"name":5}`} {
		if code, _ := try(body); code != http.StatusBadRequest {
			t.Errorf("%s should be 400, got %d", name, code)
		}
	}
	rec := httptest.NewRecorder()
	big := strings.NewReader(`{"name":"` + strings.Repeat("a", 2<<20) + `"}`)
	var v in
	if Decode(rec, httptest.NewRequest("POST", "/", big), &v) == nil || rec.Code != 400 {
		t.Error("bodies over 1 MiB must be rejected")
	}
}
