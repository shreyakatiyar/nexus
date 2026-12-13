package store

import (
	"errors"
	"fmt"
	"math"
	"sync"
	"time"
)

// PlanInfo is one purchasable plan. A zero limit means unlimited.
type PlanInfo struct {
	ID        string   `json:"id"`
	Name      string   `json:"name"`
	Price     float64  `json:"price"` // USD per month
	Seats     int      `json:"seats"`
	APICalls  int      `json:"apiCalls"` // per billing period
	StorageGB int      `json:"storageGb"`
	Features  []string `json:"features"`
}

// PlanCatalog uses the same ids and prices as the analytics data so the numbers agree.
var PlanCatalog = []PlanInfo{
	{ID: "starter", Name: "Starter", Price: PlanPrice[0], Seats: 500, APICalls: 100_000, StorageGB: 50,
		Features: []string{"Core dashboards", "Email support", "30-day history"}},
	{ID: "growth", Name: "Growth", Price: PlanPrice[1], Seats: 5000, APICalls: 2_000_000, StorageGB: 500,
		Features: []string{"Everything in Starter", "Advanced analytics", "Priority support", "1-year history"}},
	{ID: "enterprise", Name: "Enterprise", Price: PlanPrice[2], Seats: 0, APICalls: 0, StorageGB: 5000,
		Features: []string{"Everything in Growth", "Unlimited seats and API calls", "SSO and audit log", "Dedicated manager"}},
}

func PlanByID(id string) (PlanInfo, bool) {
	for _, p := range PlanCatalog {
		if p.ID == id {
			return p, true
		}
	}
	return PlanInfo{}, false
}

type PaymentMethod struct {
	Brand string `json:"brand"`
	Last4 string `json:"last4"`
	Exp   string `json:"exp"`
}

// Subscription is the workspace's single subscription.
type Subscription struct {
	Plan              string        `json:"plan"`
	PendingPlan       string        `json:"pendingPlan,omitempty"` // downgrade scheduled for the period end
	Status            string        `json:"status"`                // active | cancelling
	CancelAtPeriodEnd bool          `json:"cancelAtPeriodEnd"`
	PeriodStart       time.Time     `json:"periodStart"`
	RenewsAt          time.Time     `json:"renewsAt"`
	PaymentMethod     PaymentMethod `json:"paymentMethod"`
}

type Invoice struct {
	ID          string    `json:"id"`
	Number      string    `json:"number"`
	Date        time.Time `json:"date"`
	Amount      float64   `json:"amount"`
	Status      string    `json:"status"` // paid | failed
	Description string    `json:"description"`
}

// Usage is what the workspace has consumed this period.
type Usage struct {
	Seats     int `json:"seats"`
	APICalls  int `json:"apiCalls"`
	StorageGB int `json:"storageGb"`
}

type billing struct {
	mu       sync.RWMutex
	sub      Subscription
	invoices []Invoice // newest first
	storage  int
	nextInv  int
}

var (
	ErrSamePlan      = errors.New("already on this plan")
	ErrUnknownPlan   = errors.New("unknown plan")
	ErrNotCancelling = errors.New("subscription is not scheduled to cancel")
)

// DowngradeBlockedError says why a smaller plan cannot hold the current usage.
type DowngradeBlockedError struct{ Reason string }

func (e *DowngradeBlockedError) Error() string { return e.Reason }

func newBilling() *billing {
	now := time.Now().UTC()
	start := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)
	b := &billing{
		sub: Subscription{
			Plan: "growth", Status: "active",
			PeriodStart: start, RenewsAt: start.AddDate(0, 1, 0),
			PaymentMethod: PaymentMethod{Brand: "Visa", Last4: "4242", Exp: "08/2028"},
		},
		storage: 212,
		nextInv: 1,
	}
	// Twelve past invoices, one of which failed once and was retried.
	for i := 11; i >= 0; i-- {
		d := start.AddDate(0, -i, 0)
		inv := Invoice{ID: fmt.Sprintf("inv_%d", b.nextInv), Number: fmt.Sprintf("INV-%04d", 1000+b.nextInv), Date: d,
			Amount: PlanPrice[1], Status: "paid", Description: "Growth plan, monthly"}
		if i == 5 {
			inv.Status = "failed"
			inv.Description = "Growth plan, monthly (card declined)"
		}
		if i == 4 {
			inv.Description = "Growth plan, monthly (retry of previous failure)"
		}
		b.nextInv++
		b.invoices = append([]Invoice{inv}, b.invoices...)
	}
	return b
}

// seatsUsed counts accounts that occupy a seat: everyone except suspended users.
func (s *Store) seatsUsed() int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	n := 0
	for _, u := range s.users {
		if u.Status != "suspended" {
			n++
		}
	}
	return n
}

// Subscription returns the subscription, current usage and the plan catalog.
func (s *Store) Subscription() (Subscription, Usage, PlanInfo) {
	seats := s.seatsUsed()
	s.billing.mu.RLock()
	defer s.billing.mu.RUnlock()
	plan, _ := PlanByID(s.billing.sub.Plan)
	// API calls grow through the period, deterministically, so the meter is believable.
	day := time.Now().UTC().Day()
	calls := int(float64(plan.APICalls) * math.Min(0.92, 0.031*float64(day)))
	if plan.APICalls == 0 {
		calls = 4_100_000 + day*61_000
	}
	return s.billing.sub, Usage{Seats: seats, APICalls: calls, StorageGB: s.billing.storage}, plan
}

func (s *Store) Invoices() []Invoice {
	s.billing.mu.RLock()
	defer s.billing.mu.RUnlock()
	return append([]Invoice(nil), s.billing.invoices...)
}

// ChangePlan upgrades immediately (charging the prorated difference) and schedules a
// downgrade for the period end. It refuses a downgrade the current usage cannot fit into.
// The returned invoice is non-nil only when something was charged.
func (s *Store) ChangePlan(planID string) (Subscription, *Invoice, error) {
	target, ok := PlanByID(planID)
	if !ok {
		return Subscription{}, nil, ErrUnknownPlan
	}
	seats := s.seatsUsed()
	b := s.billing
	b.mu.Lock()
	defer b.mu.Unlock()

	current, _ := PlanByID(b.sub.Plan)
	if target.ID == current.ID {
		if b.sub.PendingPlan == "" {
			return b.sub, nil, ErrSamePlan
		}
		b.sub.PendingPlan = "" // choosing the current plan cancels a scheduled downgrade
		return b.sub, nil, nil
	}

	if target.Price < current.Price {
		if target.Seats != 0 && seats > target.Seats {
			return b.sub, nil, &DowngradeBlockedError{fmt.Sprintf("%s allows %d seats but %d are in use. Remove or suspend users first.", target.Name, target.Seats, seats)}
		}
		if target.StorageGB != 0 && b.storage > target.StorageGB {
			return b.sub, nil, &DowngradeBlockedError{fmt.Sprintf("%s includes %d GB of storage but %d GB is in use.", target.Name, target.StorageGB, b.storage)}
		}
		b.sub.PendingPlan = target.ID
		return b.sub, nil, nil
	}

	// Upgrade: charge the unused part of the period at the price difference.
	total := b.sub.RenewsAt.Sub(b.sub.PeriodStart).Hours()
	left := math.Max(0, b.sub.RenewsAt.Sub(time.Now().UTC()).Hours())
	amount := math.Round((target.Price-current.Price)*left/total*100) / 100
	inv := Invoice{
		ID: fmt.Sprintf("inv_%d", b.nextInv), Number: fmt.Sprintf("INV-%04d", 1000+b.nextInv), Date: time.Now().UTC(),
		Amount: amount, Status: "paid", Description: fmt.Sprintf("Upgrade to %s (prorated)", target.Name),
	}
	b.nextInv++
	b.invoices = append([]Invoice{inv}, b.invoices...)
	b.sub.Plan = target.ID
	b.sub.PendingPlan = ""
	return b.sub, &inv, nil
}

func (s *Store) SetCancelAtPeriodEnd(cancel bool) (Subscription, error) {
	b := s.billing
	b.mu.Lock()
	defer b.mu.Unlock()
	if !cancel && !b.sub.CancelAtPeriodEnd {
		return b.sub, ErrNotCancelling
	}
	b.sub.CancelAtPeriodEnd = cancel
	b.sub.Status = "active"
	if cancel {
		b.sub.Status = "cancelling"
	}
	return b.sub, nil
}
