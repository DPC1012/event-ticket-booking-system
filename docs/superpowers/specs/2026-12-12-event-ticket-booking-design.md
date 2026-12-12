# Event Ticket Booking System — Design

Date: 2026-12-12
Status: Approved (2026-12-12)

## 1. Intent and why

Build a complete, tested, full-stack Event Ticket Booking System for the Incubyte
TDD kata. It must demonstrate API design, relational data modelling, JWT auth,
seat-inventory correctness under concurrency, a polished React SPA, disciplined
TDD, clean code, Git hygiene, and transparent AI usage.

The assessment is the source of truth. This document records how the approved
stack will satisfy it; it does not replace the assessment.

## 2. Goals

- A REST API covering auth, admin event management, booking, add-seats, and
  cancellation, with every business rule enforced server-side.
- A real PostgreSQL database (Neon), with migrations and a repeatable local/test
  setup.
- A responsive React + Tailwind SPA covering all required user journeys and
  states.
- TDD throughout: failing test first, minimal implementation, refactor under
  green. Red-green-refactor visible in Git history.
- Meaningful automated tests: domain unit tests, HTTP integration tests,
  frontend component tests, and a small end-to-end suite.
- Honest AI transparency: co-author trailers, raw `prompts/` history, and a
  "My AI Usage" README section.

## 3. Non-goals

- No payment gateway, email delivery, refunds, seat map, waiting list, or
  multi-currency support.
- No social login, refresh-token rotation, or email verification.
- No admin self-registration endpoint (admins are provisioned by seed).
- No microservices, message queues, or container orchestration for the app.
  Docker Compose is used only to run a local Postgres for tests.
- Deployment is deferred until the core deliverables are complete.
- CI runs tests and builds; deployment pipelines are out of scope for this phase.

## 4. Anti-goals

- Do not pass tests by mocking the business logic under test.
- Do not allow seat counts to drift or oversell under concurrent requests.
- Do not leak password hashes, JWTs, or secrets into responses or the repo.
- Do not ship a frontend that only renders: real workflows and states must work.
- Do not fabricate AI history, test results, screenshots, or commits.

## 5. Constraints

- Backend: Node.js + TypeScript + Express.
- Database: PostgreSQL. Development uses Neon (pooled runtime URL plus a direct
  migration URL); tests use a local Postgres from Docker Compose. Never
  in-memory.
- ORM/migrations: Prisma.
- Auth: JWT bearer tokens; passwords hashed with bcrypt.
- Validation: Zod at HTTP boundaries.
- Tests: Vitest; Supertest for HTTP; React Testing Library for UI; Playwright
  for end-to-end.
- Frontend: React + Vite + TypeScript, HTML5, CSS3, Tailwind CSS, React Router,
  TanStack Query, React Hook Form + Zod.
- Separate npm projects: `backend/` and `frontend/` (no shared workspace).
- Timestamps stored and compared in UTC.

## 6. Approaches considered

1. **TypeScript end-to-end (chosen).** Express + Prisma + React/Vite. One
   language, shared domain vocabulary, fast TDD, small operational surface.
2. **Python/FastAPI backend.** Strong TDD ergonomics and generated OpenAPI, but
   two languages and duplicated validation models.
3. **NestJS.** Strong structure and DI, but heavy boilerplate for a single-team
   kata.

Option 1 was approved by the user. PostgreSQL on Neon was chosen by the user
over the SQLite default.

## 7. Architecture

```
backend/
  prisma/                  schema.prisma, migrations, seed script
  src/
    config/                env parsing (Zod), constants
    domain/               pure rules: money, ticket validation, cancellation
    application/          use cases: auth, events, bookings
    infrastructure/       Prisma client, repositories, JWT, password hashing
    interfaces/http/      routes, controllers, middleware, Zod schemas, errors
    app.ts                Express app factory (no listen)
    server.ts             process entrypoint
  tests/                  unit + integration
frontend/
  src/
    api/                  typed fetch client + TanStack Query hooks
    auth/                 token storage, auth context, route guards
    components/           UI primitives and shared pieces
    features/events/      list, search, card, book dialog
    features/bookings/    my bookings, cancel
    features/admin/       event CRUD + add seats
    pages/                route-level pages
    styles/               Tailwind entry + design tokens
  tests/                  RTL component tests
  e2e/                    Playwright specs
docs/
  superpowers/specs/      this design
  screenshots/            final app screenshots
  DESIGN.md               visual tokens and rationale (frontend-design pass)
prompts/                  raw, unedited AI session exports
README.md
TEST_REPORT.md
```

Layering rule: HTTP layer depends on application use cases; use cases depend on
domain rules and repository ports; infrastructure implements the ports. Domain
code imports no Express, Prisma, or JWT code.

## 8. Domain model

### User
- `id` UUID primary key
- `name` string
- `email` string, unique, lowercased
- `passwordHash` string
- `role` enum `USER | ADMIN`, default `USER`
- `createdAt` timestamptz

### Event
- `id` UUID primary key
- `code` string, unique (normalized: trimmed, uppercased)
- `name` string
- `venue` string
- `category` non-empty string (trimmed, max 50). The four assessment examples
  (concert, conference, sports, theatre) are suggestions in the UI, not a closed
  enum; "comedy" or "workshop" must be accepted.
- `dateTime` timestamptz
- `ticketPriceCents` integer, >= 0 (API field is `ticketPrice` in major units)
- `seatsAvailable` integer, >= 0
- `createdAt`, `updatedAt` timestamptz

### Booking
- `id` UUID primary key
- `userId` FK User
- `eventId` FK Event
- `tickets` integer, >= 1
- `totalPriceCents` integer — event price at booking × tickets
- `bookedAt` timestamptz
- `status` enum `CONFIRMED | CANCELLED`
- Index on `userId`, index on `eventId`

Relations: User 1—N Booking; Event 1—N Booking.

Money is stored as integer cents to avoid floating-point error. The API accepts
and returns major-unit amounts (`ticketPrice`, `totalPrice`, e.g. `25.50`); the
service converts with validation for at most two decimal places. The frontend
formats with `Intl.NumberFormat`.

## 9. API contract

Base path `/api`. JSON only. Auth is `Authorization: Bearer <jwt>`.

### Errors
```json
{ "error": { "code": "MACHINE_CODE", "message": "Clear human message", "details": [] } }
```
| HTTP | When |
|---|---|
| 400 | Malformed/invalid input (Zod) |
| 401 | Missing/invalid/expired token |
| 403 | Authenticated but not allowed (non-admin, non-owner) |
| 404 | Resource not found |
| 409 | State conflict: duplicate event code, sold out, past event, already cancelled, event has bookings |

### Auth (public)
- `POST /api/auth/register` — `{ name, email, password }` → `201 { user, token }`.
  Email unique (409 on duplicate), password minimum 8 characters, name required.
- `POST /api/auth/login` — `{ email, password }` → `200 { user, token }`.
  Invalid credentials return 401 with a generic message.
- JWT: HS256, `sub` = user id, `role`, `exp` (24h default, configurable).

### Events (JWT required for every route, per assessment "Events (Protected)")
- `POST /api/events` — admin only. Body:
  `{ code, name, venue, category, dateTime, ticketPrice, seatsAvailable }`.
  Duplicate code → 409. Creates a future or present event.
- `GET /api/events` — upcoming events only (`dateTime > now`), sorted by
  `dateTime` ascending. Admins may pass `?includePast=true` to receive all
  events (used by the admin screen).
- `GET /api/events/:id` — authenticated; returns one event regardless of whether
  it has started. Used for direct navigation, the book dialog, and the admin
  edit page. Declared after `/search`.
- `GET /api/events/search` — upcoming events, all filters optional and
  combinable: `name` (case-insensitive contains), `venue` (contains), `category`
  (exact), `dateFrom`, `dateTo` (ISO), `minPrice`, `maxPrice`. Registered before
  `/:id` routes.
- `PUT /api/events/:id` — admin only. Full detail update. Duplicate code (other
  than this event) → 409. `seatsAvailable`, when present, is the absolute
  remaining count and must be >= 0.
- `DELETE /api/events/:id` — admin only. If the event has **any** booking
  (`CONFIRMED` or `CANCELLED`), return 409 and do not delete; this preserves
  every booking record, including cancelled history. Hard delete is only for
  events that were never booked. The FK is `onDelete: Restrict`.
- `POST /api/events/:id/book` — authenticated. Body `{ tickets }`.
  - `tickets` must be an integer >= 1 (400 otherwise).
  - Event must not have started (409 otherwise).
  - `tickets <= seatsAvailable` (409 otherwise).
  - Atomic conditional decrement; create `CONFIRMED` booking with `totalPriceCents`.
  - Returns `201 { booking }`.
- `POST /api/events/:id/add-seats` — admin only. Body `{ seats }`, integer >= 1;
  atomically increments `seatsAvailable`.

### Bookings (JWT required)
- `GET /api/bookings/me` — the caller's bookings with embedded event, newest
  first. Includes cancelled bookings for history.
- `POST /api/bookings/:id/cancel` — owner only (403 otherwise).
  - 404 if missing; 409 if already cancelled; 409 if the event has started.
  - Atomically mark `CANCELLED` and increment the event's seats by `tickets`.
  - Returns `200 { booking }`; history is retained.

## 10. Business-rule enforcement

| Rule | Mechanism |
|---|---|
| Unique event code | Normalize + unique constraint; map Prisma P2002 to 409 |
| Ticket integer >= 1 | Zod + domain guard |
| No overselling | Single conditional `UPDATE ... WHERE seatsAvailable >= tickets` inside a transaction |
| Invalid booking does not change seats | Validate before any write; decrement and booking create are one transaction |
| No past-event booking | Compare UTC `dateTime` to now inside the transaction |
| Price at booking time | Read event price in the transaction; store `totalPriceCents` on the booking |
| Owner-only cancellation | Booking lookup includes `userId`; mismatch → 403 |
| Cancel before start | Event `dateTime > now` |
| Cancel only once | Conditional update `status = CONFIRMED`; zero rows → 409 |
| Seats restored on cancel | Same transaction as the status flip; increment by `tickets` |
| Delete safety | Refuse when any booking exists (confirmed or cancelled) |

Concurrency: Postgres row-level locking from the conditional `UPDATE` serializes
competing bookings for the same event. A dedicated integration test fires many
parallel bookings and asserts successes never exceed available seats.

## 11. Auth and authorization

- Passwords hashed with bcrypt (cost 12); never returned.
- JWT signed with `JWT_SECRET`, minimum length enforced at startup.
- `requireAuth` middleware verifies the token and attaches `{ userId, role }`.
- `requireAdmin` middleware returns 403 for non-admins.
- Ownership checks live in the booking use cases, not only in middleware.
- Admin provisioning: `npm run seed:admin` upserts a user from `ADMIN_EMAIL`,
  `ADMIN_PASSWORD`, `ADMIN_NAME` and sets role `ADMIN`. No secrets in code.
- Frontend stores the token in memory plus `localStorage` for reload persistence.
  Tradeoff acknowledged in the README; the assessment requires token-based auth,
  not cookie sessions.

## 12. Configuration

`backend/.env.example`:
```
# Neon pooled runtime URL (host contains "-pooler"); add pgbouncer=true
DATABASE_URL=postgresql://user:password@....neon.tech/db?sslmode=require&pgbouncer=true
# Neon direct URL for Prisma Migrate (same host without "-pooler")
DIRECT_URL=postgresql://user:password@....neon.tech/db?sslmode=require
# Local Postgres container started by docker-compose.yml
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5433/incubyte_test?schema=public
JWT_SECRET=change-me-min-32-chars
JWT_EXPIRES_IN=24h
PORT=3000
CORS_ORIGIN=http://localhost:5173
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-me-strong-password
ADMIN_NAME=Admin
```

`frontend/.env.example`:
```
VITE_API_BASE_URL=http://localhost:3000/api
```

The app fails fast at startup if required env vars are missing or invalid.
Integration tests require `TEST_DATABASE_URL`; they migrate and truncate only that
database. No test ever touches `DATABASE_URL`.

## 13. Frontend

### Routes
- `/login`, `/register` — public.
- `/` — upcoming events dashboard, search and filters.
- `/bookings` — my bookings and cancellation.
- `/admin/events` — admin event list with edit/delete/add-seats.
- `/admin/events/new`, `/admin/events/:id/edit` — admin forms.
- Unknown route → not-found page.
- Route guards: unauthenticated users go to `/login`; non-admins cannot enter
  admin routes.

### Behaviors
- Register/login forms with inline validation and clear server errors.
- Event cards show name, venue, category, date/time, price, seats left.
- Search/filter bar: text fields, category select, date range, price range,
  reset. Debounced requests via TanStack Query.
- Book dialog: quantity stepper, computed total, inline error for insufficient
  seats; button disabled when sold out or already started, with the reason shown.
- Booking controls also compare the event start time client-side, so an event
  that starts while the page is open becomes unavailable without a reload.
- My Bookings: status badges, event details, total, booking time; Cancel shown
  only when eligible (owner, confirmed, before start), with confirmation.
- Admin: create/edit forms, delete confirmation, add-seats dialog. All mutations
  invalidate the relevant queries.
- States: skeleton loaders, empty states with next action, success toasts, and
  actionable error messages. Accessible labels, keyboard focus, reduced motion.

### Visual direction
"Independent box-office / gig poster" editorial language rather than a generic
SaaS card grid: a strong display typeface paired with a readable body face, a
restrained palette with one saturated accent, ticket-stub geometry, and clear
hierarchy. Final colour and type tokens are produced in the `frontend-design`
pass and recorded in `docs/DESIGN.md`. The UI must remain responsive down to
mobile, meet contrast requirements, and respect `prefers-reduced-motion`.

## 14. Testing strategy (pre-agreed seams)

Primary seam: the HTTP API. Tests assert behaviour through public endpoints, not
Prisma internals or private functions.

1. **Domain unit tests (Vitest)** — pure rules: ticket validation, price
   calculation, cancellation eligibility, code normalization, search filter
   construction. These catch logic errors cheaply.
2. **API integration tests (Vitest + Supertest + real Postgres)** — auth, RBAC,
   event CRUD, duplicate codes, search filters, booking rules, cancellation
   rules, seat restoration, delete guard, and concurrency. This is the main
   verification seam.
3. **Frontend tests (Vitest + RTL + MSW)** — forms, route guards, event list and
   filters, booking dialog disabled/error states, my-bookings cancellation, admin
   forms.
4. **End-to-end (Playwright)** — register → browse → book → view booking →
   cancel, and an admin create → add seats → delete flow, against a running stack
   with the test database.

Test database isolation: integration tests run sequentially against a local
Postgres database from `docker-compose.yml` (`TEST_DATABASE_URL`, port 5433),
apply migrations once, and truncate tables between tests. This keeps tests
reproducible and independent of any Neon account or credential. Development
data is never touched. The concurrency test uses a bounded pool and a generous
timeout; running locally removes Neon latency as a source of flakiness.

Coverage goal: high backend coverage with emphasis on business rules; frontend
coverage on user-visible behaviour. Results published in `TEST_REPORT.md`.

## 15. Git, AI, and deliverables

- Fresh repository; first commit after the assessment was received.
- Small commits narrating red → green → refactor.
- Every AI-assisted commit carries:
  `Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>`
- `prompts/` holds raw, unedited session exports (no summaries or rewrites).
- `README.md`: overview, architecture, local setup for backend and frontend,
  environment variables, test commands, screenshots, API summary, "My AI Usage".
- `TEST_REPORT.md`: commands run, counts, coverage, and a short note on what is
  not covered.
- `docs/screenshots/`: final desktop and mobile captures.
- Secret hygiene: `.env` ignored; only `.env.example` committed. The Neon
  credential is never written to docs, code, tests, or Git; it is redacted from
  `prompts/` exports (the assessment permits credential redaction).
- Deployment deferred until the core is complete.

## 16. CI/CD

GitHub Actions workflow `.github/workflows/ci.yml`, triggered on push and pull
request to `main`:

- **backend job** — Node 24, `npm ci`, lint, typecheck, a Postgres 16 service
  container, `prisma migrate deploy` against the service, the full backend test
  suite with coverage, and a coverage artifact upload. CI uses dummy secrets
  (`JWT_SECRET`) and no Neon credentials.
- **frontend job** — Node 24, `npm ci`, lint, typecheck, component tests, and a
  production build.
- **e2e job** — after both jobs pass, Playwright (Chromium) against the built
  stack backed by the Postgres service.

Local equivalent: `docker compose up -d` for test Postgres, then the documented
backend and frontend test commands. The CI workflow is the source of truth for
the "it builds and tests clean" check before delivery.

## 17. Delivery order

1. Backend foundation: env/config, Prisma schema + migration, app factory,
   error handling, health check.
2. Auth: registration, login, JWT middleware, admin seed (TDD).
3. Events: create/list/search/update/delete/add-seats, unique code, RBAC (TDD).
4. Bookings: book, my bookings, cancel, concurrency (TDD).
5. Frontend foundation: Vite/Tailwind, routing, auth, API client, design tokens.
6. Frontend features: dashboard/search, booking, my bookings, admin.
7. Tests: fill integration/frontend/E2E gaps; coverage and test report.
8. CI/CD: add the GitHub Actions workflow and verify it locally.
9. Documentation: README, screenshots, `prompts/`, final verification.
10. Deployment (after core): choose hosts and deploy; add the live link.

## 18. Resolved items

- Neon: user supplied a pooled URL; `DIRECT_URL` is the same host without
  `-pooler`, used only by Prisma Migrate.
- Test database: local Postgres via Docker Compose (approved).
- Admin seed: user sets `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `backend/.env`.
- Deployment: deferred until the core deliverables are done.
- CI/CD: in scope (GitHub Actions).
- Delete with cancelled bookings: refuse when any booking exists.
- Event detail: `GET /api/events/:id` added; admin list supports `includePast`.
- Category: free text with suggested values.
