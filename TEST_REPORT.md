# Test Report — Event Ticket Booking System

Date: 13 December 2026

## Environment

- OS: Windows 11 (local runs), Ubuntu (CI)
- Node.js v24.15.0, npm 12.0.2
- Backend tests: PostgreSQL 16 via Docker Compose on `localhost:5433` (`incubyte_test`)
- E2E: Playwright Chromium against a seeded local stack (backend `:3001`, frontend `:5173`)

## Results

| Suite | Command | Result |
|---|---|---|
| Backend unit/integration | `cd backend && npm run test:coverage` | **81 tests passed** (19 files) |
| Backend coverage | (v8, `src/**`) | Lines **91.79%** (671/731), statements 91.79%, functions **98.41%** (62/63), branches **91.70%** (188/205) |
| Backend lint / typecheck | `npm run lint`, `npm run typecheck` | Clean (0 errors) |
| Frontend unit/integration | `cd frontend && npm test` | **51 tests passed** (11 files) |
| Frontend lint / typecheck / build | `npm run lint`, `npm run typecheck`, `npm run build` | Typecheck and production build clean; lint reports 4 warnings only (see below) |
| E2E journeys | `cd frontend && npm run e2e` | **4 passed** (user booking/cancel, refresh resilience, admin management, layout stability) |
| E2E screenshots | `npx playwright test e2e/screenshots.spec.ts` | **1 passed** (runs first, against the untouched seed, and produces the PNGs in `docs/screenshots/`) |

## What the backend suite covers

- Registration, login, JWT auth, `requireAuth`/`requireAdmin` guards, duplicate email, invalid input, no password-hash leakage.
- Admin seed (create, idempotent password update).
- Event creation: admin-only, unique codes (trimmed/uppercased), duplicate-code conflicts, money handling in integer cents.
- Listing upcoming events, admin `includePast`, detail by id (including past events), and search filters (name, venue, category, date range, price range).
- Event update and guarded delete: an event with any booking (confirmed or cancelled) returns `409 EVENT_HAS_BOOKINGS`.
- Add seats: whole-number increments ≥ 1 only, invalid values leave seats unchanged.
- Booking: integer ticket validation, capacity checks, past-event rejection, price snapshot at booking time, and seat counts unchanged on invalid requests.
- My bookings and cancellation: owner-only, once-only, before event start, seat restoration, cancelled history retained.
- Concurrency proofs: 20 parallel bookings against 5 seats produce exactly 5 bookings and 15 insufficient-seat errors with 0 seats left; 10 parallel cancels produce exactly 1 success and seats restored exactly once.

Lowest-coverage backend areas (honest gaps): `errorHandler.ts` (44% — generic 500/unexpected-error branches are hard to trigger through the API), `server.ts` (0% — process entrypoint, exercised by running the server/E2E stack rather than unit tests), and parts of the Prisma repositories' error-translation branches.

## What the frontend suite covers

- Auth pages (validation, server errors, session persistence), route guards, and admin redirect for non-admins.
- Session restore: a cached user keeps the session alive when `/auth/me` fails with a network/500 error, a `401` clears the token and cached user, and the token is retained for a later retry when no user is cached.
- Events dashboard: loading/empty/error states, debounced search and filters sent to the search endpoint, sold-out/started disabled states.
- Booking dialog: quantity validation, live total, successful POST once, server-error state staying open, focus trap, Escape close, and focus return to the trigger (keyboard test).
- My Bookings: confirmed/cancelled states, cancel confirmation, server-error state.
- Admin: create/edit forms with validation and server alerts, delete confirmation including the 409 bookings-conflict message, add-seats validation.
- Accessibility: axe-core checks (all rules except `color-contrast`, which is unreliable under jsdom) for the login, register, dashboard, my-bookings, and admin pages assert no violations.

Frontend lint warnings (non-blocking, acknowledged): fast-refresh export warnings in `AuthContext.tsx` and `ToastProvider.tsx`, a `setState`-in-effect warning in `AuthContext.tsx` (session bootstrap synchronising with `localStorage`), and a React Compiler memoisation warning for React Hook Form in `BookDialog.tsx`.

## E2E coverage

- User journey: register → browse/search → book 2 tickets (total verified) → My Bookings → cancel → seats restored on the dashboard.
- Refresh resilience: after registering, a reload with `/auth/me` forced to return `500` keeps the user signed in and the token stored (the old behaviour signed them out permanently).
- Admin journey: sign in → create event → add 10 seats → edit name → book a seat → delete attempt blocked with the server's 409 message → create a second event → delete it successfully.
- Layout stability: an empty tickets page (no scrollbar) and the events page (scrolling) keep the same viewport width and header position; Chromium is launched without Playwright's `--hide-scrollbars` so real scrollbar geometry is exercised.
- Screenshots spec regenerates every image in `docs/screenshots/` from the seeded stack. It runs in its own Playwright project before the journey specs, so documentation images never contain events or bookings created by other tests.

## Not covered / limitations

- No payment processing, email delivery, or seat-selection map (not required by the assessment).
- Backend tests run against a local Docker PostgreSQL, not the hosted Neon database; migrations are applied per run with `prisma migrate deploy`.
- Frontend code coverage is not gated; backend coverage is reported but not threshold-enforced in CI.
- Accessibility contrast is checked by token review, not by axe in a real browser (jsdom cannot compute contrast reliably).
- CI (`.github/workflows/ci.yml`) runs on GitHub Actions for every push to `main` (backend, frontend, and E2E jobs; on pushes to `main` those gate the Render and Vercel deploy jobs, which stay skipped on pull requests).
- Concurrency is proven with 20 parallel requests locally, not load-tested at scale.

## Deployment and CD verification (2026-12-13)

Production hosting (free tiers): React SPA on Vercel, Express API on Render, PostgreSQL on Neon. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

- PR gate: on PR #1 (runs 49103693241 and 49105176416) Backend/Frontend/E2E passed and both deploy jobs were `skipped`.
- Merge to `main`: run 49108944904 — all three suites passed, then `Deploy backend` and `Deploy frontend` succeeded. Deploy jobs run only on `main` after E2E, pinned to the tested commit.
- Frontend env fix: run 49109485642 — the Vercel `VITE_API_BASE_URL` variable is marked Sensitive, so `vercel pull` wrote the literal placeholder `[SENSITIVE]` into `.env.production.local` and the first production bundle baked that in as the API base. The workflow now rewrites `VITE_API_BASE_URL` from the public `BACKEND_URL` variable after pull; the redeployed bundle contains `https://incubyte-events-api.onrender.com/api` and no `localhost:3000`.
- Live API journey (direct calls against the Render service): register → 201; list upcoming events → 200 (3 events); book 1 ticket → 201 `CONFIRMED` with the total taken from the event price; My Bookings → 200; cancel → 200 `CANCELLED`; event seats restored; the cancelled booking remains in history with status `CANCELLED`.
- Live browser journey (Playwright against the Vercel deployment): register through the UI → dashboard; book 1 seat via the dialog; My Bookings shows the booking; cancel through the UI confirmation → booking cancelled; no failed requests.
- HTTP checks: `GET /health` → 200 `{"status":"ok"}`; unauthenticated `GET /api/events` → 401; CORS preflight from the Vercel origin → 204 with `access-control-allow-origin` matching that origin; SPA deep link `/my-bookings` → 200 HTML; JS/CSS assets → 200 with correct content types.
- Keep-alive: manual `keep-alive.yml` run 49110189258 succeeded in 8s; the schedule pings `/health` every 10 minutes when `BACKEND_URL` is set.
