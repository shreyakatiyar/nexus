// Package httpx holds the JSON envelope helpers shared by every handler.
package httpx

import (
	"encoding/json"
	"errors"
	"net/http"
)

type errorDetail struct {
	Code    string            `json:"code"`
	Message string            `json:"message"`
	Fields  map[string]string `json:"fields,omitempty"`
}

// JSON writes v with the given status.
func JSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// Data wraps a payload in the standard { "data": ... } envelope.
func Data(w http.ResponseWriter, status int, v any) {
	JSON(w, status, map[string]any{"data": v})
}

// Error writes the standard { "error": { code, message, fields } } envelope.
func Error(w http.ResponseWriter, status int, code, message string) {
	JSON(w, status, map[string]any{"error": errorDetail{Code: code, Message: message}})
}

// ValidationError reports per-field problems with a 422.
func ValidationError(w http.ResponseWriter, fields map[string]string) {
	JSON(w, http.StatusUnprocessableEntity, map[string]any{
		"error": errorDetail{Code: "VALIDATION_ERROR", Message: "Please correct the highlighted fields.", Fields: fields},
	})
}

// Decode reads a JSON body (max 1 MiB) and rejects unknown fields.
func Decode(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		Error(w, http.StatusBadRequest, "BAD_REQUEST", "Malformed request body.")
		return errors.New("bad body")
	}
	return nil
}
