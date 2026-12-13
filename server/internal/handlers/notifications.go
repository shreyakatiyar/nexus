package handlers

import (
	"errors"
	"math"
	"net/http"
	"strconv"

	"nexus/server/internal/httpx"
	"nexus/server/internal/middleware"
	"nexus/server/internal/store"
)

type Notifications struct{ Store *store.Store }

func (h *Notifications) List(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	q := r.URL.Query()
	fields := map[string]string{}
	filter := q.Get("filter")
	if filter != "" && filter != "all" && filter != "unread" {
		fields["filter"] = "Must be all or unread."
	}
	page, pageSize := 1, 20
	if v := q.Get("page"); v != "" {
		if n, err := strconv.Atoi(v); err != nil || n < 1 {
			fields["page"] = "Must be 1 or more."
		} else {
			page = n
		}
	}
	if v := q.Get("pageSize"); v != "" {
		if n, err := strconv.Atoi(v); err != nil || n < 1 || n > 100 {
			fields["pageSize"] = "Must be between 1 and 100."
		} else {
			pageSize = n
		}
	}
	if len(fields) > 0 {
		httpx.ValidationError(w, fields)
		return
	}
	res := h.Store.ListNotifications(p.User.ID, filter == "unread", page, pageSize)
	items := res.Items
	if items == nil {
		items = []store.Notification{}
	}
	httpx.JSON(w, http.StatusOK, map[string]any{
		"data": items,
		"meta": map[string]any{
			"page": page, "pageSize": pageSize, "total": res.Total, "unread": res.Unread,
			"totalPages": int(math.Ceil(float64(res.Total) / float64(pageSize))),
		},
	})
}

func (h *Notifications) UnreadCount(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	httpx.Data(w, http.StatusOK, map[string]int{"unread": h.Store.UnreadCount(p.User.ID)})
}

func (h *Notifications) SetRead(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	var body struct {
		Read *bool `json:"read"`
	}
	if httpx.Decode(w, r, &body) != nil {
		return
	}
	if body.Read == nil {
		httpx.ValidationError(w, map[string]string{"read": "read is required."})
		return
	}
	n, err := h.Store.SetNotificationRead(p.User.ID, r.PathValue("id"), *body.Read)
	if errors.Is(err, store.ErrNotFound) {
		httpx.Error(w, http.StatusNotFound, "NOT_FOUND", "Notification not found.")
		return
	}
	httpx.Data(w, http.StatusOK, n)
}

func (h *Notifications) ReadAll(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	httpx.Data(w, http.StatusOK, map[string]int{"affected": h.Store.MarkAllNotificationsRead(p.User.ID)})
}

func (h *Notifications) Delete(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	if errors.Is(h.Store.DeleteNotification(p.User.ID, r.PathValue("id")), store.ErrNotFound) {
		httpx.Error(w, http.StatusNotFound, "NOT_FOUND", "Notification not found.")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Notifications) ClearRead(w http.ResponseWriter, r *http.Request) {
	p, _ := middleware.PrincipalFrom(r.Context())
	httpx.Data(w, http.StatusOK, map[string]int{"affected": h.Store.ClearReadNotifications(p.User.ID)})
}
