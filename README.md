# Event Ticket Booking System

A full-stack event ticket booking application ("Turnstile") built for the Incubyte TDD assessment. Users browse upcoming events, search and filter them, book seats, and manage their bookings. Admins manage the whole programme: create, edit, and delete events, and add seats.

## Live demo

- **App**: https://event-ticket-booking-system-mauve.vercel.app
- **API**: https://incubyte-events-api.onrender.com — `GET /health` returns `{"status":"ok"}`

The free Render service sleeps after ~15 minutes idle; the first request afterwards can take up to a minute. A scheduled GitHub Actions workflow pings `/health` every 10 minutes to keep it warm.

## Features

- **Accounts**: registration and login with bcrypt-hashed passwords and JWT bearer tokens; role-based access (`USER` / `ADMIN`).
- **Events**: admin CRUD with unique event codes (trimmed, stored uppercase), upcoming-events listing, detail view, and search/filter by name, venue, category, date range, and price range.
- **Booking**: integer ticket quantities ≥ 1, capacity and past-event checks, price snapshot at booking time (money stored as integer cents in the database, exposed in major units by the API). Invalid bookings never change seat availability, and seat decrements are atomic under concurrency (a conditional update inside a transaction).
- **Cancellation**: booking owner only, before the event starts, exactly once, restoring seats; cancelled bookings remain in history with their status.
- **Admin guards in the UI and API**: event deletion returns `409 EVENT_HAS_BOOKINGS` when any booking exists; seat additions accept whole numbers ≥ 1.
- **Frontend**: responsive React SPA with loading, empty, success, and error states; accessible dialogs (focus trap, Escape, focus return), skip link, visible focus rings, and `prefers-reduced-motion` support.

## Architecture

```
┌──────────────────────────────┐        HTTP/JSON (JWT)        ┌───────────────────────────────────────────────┐
│  Frontend (React + Vite)     │ ────────────────────────────▶ │  Backend (Express + TypeScript)                 │
│  src/features                │                               │  interfaces/http → application → domain rules   │
│   events / bookings / admin  │ ◀──────────────────────────── │  infrastructure (Prisma repositories, security) │
│  TanStack Query cache        │                               └──────────────────┬────────────────────────────┘
└──────────────────────────────┘                                                  │ Prisma
                                                                     ┌────────────▼────────────┐
                                                                     │  PostgreSQL             │
                                                                     │  users / events / bookings│
                                                                     └─────────────────────────┘
```

The backend follows a layered structure: HTTP routes and Zod schemas, application services (`EventService`, `BookingService`, `AuthService`) that own the business rules, domain helpers (money in cents, event/booking rules, typed errors), and Prisma repositories behind ports.

## Tech stack

- **Backend**: Node.js 24, TypeScript, Express 5, Prisma 6, PostgreSQL 16, Zod, bcryptjs, jsonwebtoken
- **Frontend**: React 19, Vite 8, Tailwind CSS 4, React Router 7, TanStack Query, React Hook Form + Zod
- **Tests**: Vitest + Supertest (backend), Vitest + Testing Library + MSW + axe-core (frontend), Playwright (E2E)
- **CI**: GitHub Actions (backend, frontend, and E2E jobs)

## Prerequisites

- Node.js 24 and npm
- Docker (for the local test database) — or any reachable PostgreSQL for `TEST_DATABASE_URL`
- A PostgreSQL database for development (local Docker Postgres works; `docker compose up -d` in the repo root starts one on port 5433)

## Backend setup

```bash
cd backend
cp .env.example .env   # then edit the values
npm install
npx prisma generate
npx prisma migrate deploy   # apply migrations (or: npm run prisma:migrate for dev)
```

`backend/.env` keys:

| Key | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string used by Prisma at runtime |
| `DIRECT_URL` | no | Direct (non-pooled) connection for migrations when using a pooler |
| `TEST_DATABASE_URL` | for tests/E2E | Separate database used by the test suite and E2E server |
| `JWT_SECRET` | yes | At least 32 characters |
| `PORT` | no | Defaults to 3000 |
| `CORS_ORIGIN` | no | Defaults to `http://localhost:5173` |
| `BCRYPT_ROUNDS` | no | Defaults to 12 |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | for seeding | Used by `npm run seed:admin` |

Create/update the admin account, then start the API:

```bash
npm run seed:admin
npm run dev            # http://localhost:3000  (GET /health → { "status": "ok" })
```

## Frontend setup

```bash
cd frontend
cp .env.example .env   # VITE_API_BASE_URL, defaults to http://localhost:3000/api
npm install
npm run dev            # http://localhost:5173
```

## Deployment

The app is deployable on free tiers: React on Vercel, Express on Render, PostgreSQL on Neon.
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the full setup, CI/CD gate, and verification steps.

## Running the tests

```bash
docker compose up -d   # local PostgreSQL for backend tests (port 5433)

cd backend
npm test               # Vitest + Supertest integration suite (81 tests)
npm run test:coverage  # same suite with v8 coverage

cd ../frontend
npm test               # Vitest + Testing Library + axe (51 tests)
npm run e2e            # Playwright: starts its own seeded backend (:3001) + frontend (:5173)
```

See [TEST_REPORT.md](TEST_REPORT.md) for the full results, coverage numbers, and known gaps. CI runs the same commands on GitHub Actions (`.github/workflows/ci.yml`).

## API summary (all under `/api`, JWT `Authorization: Bearer …` unless noted)

| Method & path | Auth | Description |
|---|---|---|
| `POST /auth/register` | public | Register; returns `{ token, user }` |
| `POST /auth/login` | public | Login; returns `{ token, user }` |
| `GET /auth/me` | user | Current user |
| `POST /events` | admin | Create event (unique `code`) |
| `GET /events` | user | Upcoming events; `?includePast=true` is admin-only |
| `GET /events/search` | user | Filters: `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice` |
| `GET /events/:id` | user | Event detail (past events included) |
| `PUT /events/:id` | admin | Update event fields |
| `DELETE /events/:id` | admin | Delete; `409 EVENT_HAS_BOOKINGS` if any booking exists |
| `POST /events/:id/add-seats` | admin | `{ seats }` whole number ≥ 1 |
| `POST /events/:id/book` | user | `{ tickets }`; 201 with the booking (price snapshot) |
| `GET /bookings/me` | user | Own bookings, newest first, with event details |
| `POST /bookings/:id/cancel` | user (owner) | Cancel before start, once; restores seats |

Errors use a consistent envelope: `{ "error": { "code": "...", "message": "..." } }`.

## Screenshots

Captured from the seeded E2E stack (`frontend/e2e/screenshots.spec.ts` regenerates them):

**Sign in** — split-panel auth shell with the Turnstile identity.

![Login](docs/screenshots/01-login.png)

**Create account**

![Register](docs/screenshots/02-register.png)

**Events dashboard (desktop)** — ticket-stub cards with vertical serial spine, category badges, and disabled sold-out state.

![Events dashboard](docs/screenshots/03-events-dashboard.png)

**Events dashboard (mobile, 390px)** — filters stack above the event list.

![Events dashboard mobile](docs/screenshots/04-events-dashboard-mobile.png)

**Booking dialog** — seat quantity, live total, and server-error handling in a native dialog.

![Book dialog](docs/screenshots/05-book-dialog.png)

**My bookings** — a cancelled booking keeps its history and shows seats returned to the pool.

![My bookings cancelled](docs/screenshots/06-my-bookings-cancelled.png)

**Admin event management** — the whole programme including the past event.

![Admin events](docs/screenshots/07-admin-events.png)

**Create event form**

![Event form](docs/screenshots/08-event-form.png)

**Add seats dialog**

![Add seats](docs/screenshots/09-add-seats-dialog.png)

## Limitations

- No payments, email notifications, or assigned-seat selection — bookings reserve a quantity of seats, per the assessment scope.
- Tests run against a local Docker PostgreSQL (migrations applied each run); the hosted database is a development configuration, not a test target.
- Accessibility contrast was reviewed by token choice and axe checks (contrast excluded under jsdom); there is no browser-based contrast automation.
- The live deployment linked above is the optional brownie-points extra; the seeded E2E stack remains the fully reproducible demo environment (same journeys, deterministic data).

## My AI Usage

**Tools used**

- **OpenCode**, an AI coding agent running in the terminal, with the model configured for the sessions (commit trailers read `Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>`).
- **Superpowers skills** installed in OpenCode: `brainstorming` for design, `writing-plans` for the implementation plan, `test-driven-development` / `tdd` for the red-green-refactor workflow, `executing-plans` for inline task execution, `frontend-design` for the visual identity (`docs/DESIGN.md`), and `impeccable` for the accessibility/polish audit (axe checks, contrast tightening, heading order, motion preferences).
- **Playwright** (not an AI tool) for end-to-end tests and screenshot capture.

**How I used them**

I directed the work in `AGENTS.md`: the tech stack (Express/Prisma/PostgreSQL, React/Vite/Tailwind, Vitest/Playwright) was my choice and had to be approved before any code; the AI then executed the approved plan task by task. Concretely, the AI:

- Turned the assessment into a requirements checklist and a design doc, then a task-by-task implementation plan (`docs/superpowers/`) — I reviewed and approved both before implementation started.
- Wrote the backend test-first, task by task: Prisma schema and migration, auth, admin seed, event CRUD/search, guarded delete, add-seats, atomic booking, my-bookings/cancellation, and finally the concurrency proofs (20 parallel bookings on 5 seats; 10 parallel cancels). Tests were run at every step and failures were fixed in the implementation, not the assertions.
- Built the frontend feature by feature (auth, dashboard/search, booking dialog, my bookings, admin) with component tests using MSW, then ran the `impeccable` audit: axe found heading-order violations (fixed), and I tightened low-contrast text tokens, added a skip link, and respected `prefers-reduced-motion`.
- Built the E2E stack (seeded backend server + Playwright journeys) and the GitHub Actions workflow.
- Captured the screenshots above with a Playwright spec — which also caught a real bug the jsdom tests missed: native `<dialog>` elements were not centred because Tailwind's preflight resets their margins. The fix (centre + `max-height`) is verified visually in the book-dialog and add-seats screenshots.

I reviewed the diffs, ran every suite myself through the agent, and kept small, descriptive commits with the required AI co-author trailer. The raw OpenCode session exports are in `prompts/` exactly as the tool writes them; only credentials/local paths were redacted, as the assessment permits.

**Reflection**

The biggest win was discipline, not speed: forcing test-first development meant business rules (overselling prevention, owner-only cancellation, guarded deletion) were proven rather than assumed, and the concurrency tests would have been very hard to retrofit convincingly. The AI was strongest at boilerplate, repetitive test scaffolding, and surfacing edge cases I might have missed (for example `Vite` picking up Playwright specs as unit tests, caught and excluded). It was weakest exactly where feedback loops were missing — the dialog-centring bug passed 48 component tests and only appeared when a real browser rendered a screenshot. That reinforced the workflow I used throughout: never trust a green suite alone; run the real stack (E2E, screenshots, coverage) and fix what the rendered app actually shows. I can explain and defend every design decision in this repository, including the ones the AI proposed, because each one landed with a failing test first and a human decision behind it.

## Repository layout

- `backend/` — Express API (TypeScript, Prisma, PostgreSQL)
- `frontend/` — React SPA (Vite, Tailwind, React Router, TanStack Query)
- `docker-compose.yml` — local PostgreSQL 16 for backend tests (port 5433)
- `docs/` — design document, screenshots, and the Superpowers spec/plan
- `prompts/` — raw AI session exports
- `TEST_REPORT.md` — test results and coverage
