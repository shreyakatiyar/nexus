package handlers

import (
	"errors"
	"net/http"

	"nexus/server/internal/httpx"
	"nexus/server/internal/middleware"
	"nexus/server/internal/store"
)

type Subscription struct{ Store *store.Store }

type subscriptionView struct {
	store.Subscription
	PlanInfo store.PlanInfo   `json:"planInfo"`
	Usage    store.Usage      `json:"usage"`
	Plans    []store.PlanInfo `json:"plans"`
}

func (h *Subscription) view() subscriptionView {
	sub, usage, plan := h.Store.Subscription()
	return subscriptionView{Subscription: sub, PlanInfo: plan, Usage: usage, Plans: store.PlanCatalog}
}

func (h *Subscription) Get(w http.ResponseWriter, _ *http.Request) {
	httpx.Data(w, http.StatusOK, h.view())
}

func (h *Subscription) Invoices(w http.ResponseWriter, _ *http.Request) {
	httpx.Data(w, http.StatusOK, h.Store.Invoices())
}

// ChangePlan upgrades now (prorated charge) or schedules a downgrade for the period end.
func (h *Subscription) ChangePlan(w http.ResponseWriter, r *http.Request) {
	actor, _ := middleware.PrincipalFrom(r.Context())
	var body struct {
		Plan string `json:"plan"`
	}
	if httpx.Decode(w, r, &body) != nil {
		return
	}
	_, inv, err := h.Store.ChangePlan(body.Plan)
	var blocked *store.DowngradeBlockedError
	switch {
	case errors.Is(err, store.ErrUnknownPlan):
		httpx.ValidationError(w, map[string]string{"plan": "Unknown plan."})
		return
	case errors.Is(err, store.ErrSamePlan):
		httpx.Error(w, http.StatusConflict, "SAME_PLAN", "You are already on this plan.")
		return
	case errors.As(err, &blocked):
		httpx.Error(w, http.StatusUnprocessableEntity, "DOWNGRADE_BLOCKED", blocked.Reason)
		return
	}
	if inv != nil {
		h.Store.Notify(actor.User.ID, store.CatBilling, "Plan upgraded", inv.Description+": $"+money(inv.Amount)+" charged.", "/subscriptions")
	}
	httpx.Data(w, http.StatusOK, map[string]any{"subscription": h.view(), "invoice": inv})
}

func (h *Subscription) Cancel(w http.ResponseWriter, r *http.Request) { h.setCancel(w, r, true) }
func (h *Subscription) Resume(w http.ResponseWriter, r *http.Request) { h.setCancel(w, r, false) }

func (h *Subscription) setCancel(w http.ResponseWriter, r *http.Request, cancel bool) {
	actor, _ := middleware.PrincipalFrom(r.Context())
	if _, err := h.Store.SetCancelAtPeriodEnd(cancel); err != nil {
		httpx.Error(w, http.StatusConflict, "NOT_CANCELLING", "The subscription is not scheduled to cancel.")
		return
	}
	title := "Subscription will cancel"
	if !cancel {
		title = "Subscription resumed"
	}
	h.Store.Notify(actor.User.ID, store.CatBilling, title, "Changed by "+actor.User.Name+".", "/subscriptions")
	httpx.Data(w, http.StatusOK, h.view())
}
