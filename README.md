# Nexus

A SaaS management dashboard: React front end plus a realistic mock REST API written in Go.
Modules: auth and RBAC, dashboard, users, roles and permissions, analytics, subscriptions, settings, notifications.

**Stack.** React 19 (JavaScript), Vite, Tailwind v4, React Router, Redux Toolkit, TanStack Query / Table v9 / Virtual,
Recharts, React Hook Form + Zod, Lucide. Backend: Go (stdlib `net/http`, golang-jwt, bcrypt).

## Quick start

Requirements: Node 20+ and a recent Go toolchain (1.22+ routing).

```bash
npm install
npm run dev        # web on :5173, API on :8080 (concurrently)
```

Demo accounts (password `Password123!`):

| Account | Role | Can |
|---|---|---|
| admin@nexus.dev | admin | everything, including editing the permission matrix and the dev chaos menu |
| manager@nexus.dev | manager | manage users and subscriptions, read analytics |
| viewer@nexus.dev | viewer | read-only dashboard, notifications, own profile |

Copy `.env.example` if you want to change ports, latency or the JWT secret. All values are optional.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `dev:web` / `dev:api` | Run both servers, or one |
| `npm run lint` | ESLint (flat config, React Compiler rules) |
| `npm test` | Vitest unit and component tests |
| `npm run test:api` | Go tests |
| `npm run build` / `preview` | Production build / serve it |
| `npm run check` | lint + test + build |
| `npm run test:e2e`, `test:a11y`, `test:responsive`, `test:perf` | Browser scripts in `e2e/` (see below) |

## Architecture

```
 Browser (React SPA)                                  Go API (server/)
┌──────────────────────────────────┐   HTTPS/JSON   ┌───────────────────────────────┐
│ router ── guards (RBAC)          │                │ middleware: CORS, latency,    │
│ features/<module>                │  Bearer JWT    │   chaos, authn, permission    │
│   pages ─ components ─ hooks     │ ─────────────▶ │ handlers ── store (in-memory, │
│ TanStack Query (server state)    │ ◀───────────── │   mutex-guarded, seeded)      │
│ Redux (session, UI)              │  refresh token │ auth: JWT, bcrypt, matrix     │
│ services/httpClient (refresh)    │   rotation     └───────────────────────────────┘
└──────────────────────────────────┘
```

### Front end (`src/`)

- `app/` router, providers, shells, error boundaries, route announcer, offline banner.
- `features/<module>/` self-contained modules (`*.api.js`, `hooks.js`, components, page). Modules don't import each other's internals.
- `components/ui` design-system primitives (Modal, Meter, Checkbox, DataTable...). `/design-system` shows them in dev.
- `services/` the HTTP client, query client, cache policy and `ApiError`.
- `lib/` pure helpers (formatting, usage maths, query keys, toasts), unit-tested.

**State split.** Server data lives only in TanStack Query. Redux holds the session (user, permissions) and small UI state.
Table state (page, sort, filters, search, visible columns) lives in the URL so views are shareable and survive refresh.

**Auth.** A 15-minute access JWT is kept in memory. A rotating, single-use refresh token is kept in `localStorage`.
Concurrent 401s share one refresh call (single-flight) and the failed requests are replayed. A failed refresh ends the session.

**Permissions** are `resource:action` strings. The UI hides what you can't do (`<Can>`, `RequirePermission`), but the server
enforces every check. If the server returns 403 `FORBIDDEN`, the client re-reads `/auth/me`, refreshes its permissions,
invalidates all queries and shows a toast, so an admin changing a role takes effect without a re-login.

**Data fetching policy** (`services/cachePolicy.js`, `queryClient.js`): per-resource stale times (static 5 min, aggregates 2 min,
lists 30 s), retry only for network errors, 5xx and 429 (max 2, jittered backoff, `Retry-After` honoured), mutations never auto-retry.

**Optimistic updates** are used where rollback is cheap and the outcome is predictable: user status, delete, bulk actions,
notification read/delete. The pattern is snapshot, edit the cache, restore on error, and invalidate once the last in-flight
mutation settles. Operations with money or server-computed results (plan changes, password, org settings) are *not*
optimistic; they show pending state and update on success.

**Performance.** Routes are lazy; the sidebar prefetches a route on hover/focus. The users table is virtualized and the next
page is prefetched. Vendor chunks: react, router, query, table; the Recharts chunk is shared only by Dashboard and Analytics.

**Accessibility.** Skip link, focus-managed `<main>`, route-change announcements, focus-trapping modals that restore focus,
24px minimum targets, axe-core clean on all pages in light and dark at desktop and mobile widths.

### API (`server/`)

Base path `/api/v1`. Errors are `{ "error": { "code", "message", "fields?" } }`. Lists use `page`, `pageSize`, `sort`, `order`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `GET /auth/me` |
| Dashboard / analytics | `GET /dashboard/summary`, `/dashboard/activity`, `/analytics/revenue`, `/analytics/user-growth`, `/analytics/subscriptions` |
| Users | `GET/POST /users`, `GET/PATCH/DELETE /users/{id}`, `POST /users/bulk` |
| Roles | `GET /roles`, `PATCH /roles/{role}` |
| Subscription | `GET /subscription`, `/subscription/invoices`, `PUT /subscription/plan`, `POST /subscription/cancel`, `/subscription/resume` |
| Notifications | `GET /notifications`, `/notifications/unread-count`, `POST /notifications/read-all`, `/clear-read`, `PATCH/DELETE /notifications/{id}` |
| Settings | `GET/PATCH /me/profile`, `GET/PUT /me/preferences`, `POST /me/password`, `GET/PATCH /org` |
| Dev | `GET /health`, `GET/PUT /dev/chaos` (admin) |

**Permission matrix rules.** Admin is locked; `notifications:read` and `profile:update` are always granted; `roles:update` is
admin-only; a write permission requires its matching read permission.

**Plan changes.** Upgrades apply immediately with a prorated invoice. Downgrades are scheduled for period end and rejected if
current seats or storage wouldn't fit the new plan.

**Failure injection.** Admins can open the bug-icon menu in the top bar (dev builds) to set a failure rate, status
(500/503/429), scope (writes or all) and extra latency. Any request can also force a failure with the header `X-Nexus-Chaos: <status>`.
Auth, health and dev endpoints are exempt. This is how retry, rollback and error states are exercised.

## Design decisions and trade-offs

- **In-memory data.** The store is mutex-guarded and deterministically seeded; everything resets on restart. Some totals follow
  today's date (the user count is derived from the analytics series), so don't hard-code them in tests.
- **Refresh token in `localStorage`.** A mock-only shortcut. A real backend should use an httpOnly, SameSite cookie.
- **Demo accounts are protected** from deletion, suspension and password change so the demo can't lock itself out.
- **Go over Express.** Gives real concurrency and typed handlers; the REST contract is the same, so a Node backend can replace it.
- **Chunking.** Forcing recharts/redux into named manual chunks made the bundler import the charts chunk from the entry bundle
  (every page paid for charts). Leaving them to the bundler keeps charts off the login and users routes.

## Testing

- **Unit/component:** `npm test`, 74 tests covering the HTTP client (refresh, single-flight, replay), retry policy, optimistic
  cache helpers, schemas, permission guards, modal focus handling and error boundaries.
- **Go:** `npm run test:api` (about 91% cross-package coverage). CI also runs `go test -race`; the race detector needs cgo, which
  some local setups (including the author's Windows machine) don't have.
- **Browser scripts (`e2e/`).** Headless Chromium/Edge driven over CDP, no Playwright dependency. Start the app first
  (`npm run dev`), then run a script. Set `BROWSER_PATH` if your Edge/Chrome is elsewhere.
  - `phase2` to `phase6`: feature flows per module (auth, dashboard, users, roles/chaos, subscriptions/notifications/settings).
  - `a11y`: axe-core across pages, themes and viewports. `responsive`: overflow and tap-target audit from 320 to 1440px.
    `perf`: FCP/LCP on a production build with CPU and network throttling.
  - **Run them against a fresh server.** They mutate data (suspend, delete, change roles); `phase4` and `phase5` in particular
    expect a restarted API.

## Known limitations

- No real persistence, email, or payment processing; invoices and notifications are generated.
- The `e2e/` scripts are bespoke, not a CI-ready harness; CI runs lint, unit tests, build and Go vet/tests.
- Design-system page and the chaos menu are development-only.
