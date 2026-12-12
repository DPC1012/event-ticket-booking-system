# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary: attendees.** People looking for a night out at a small venue programme (concerts, comedy, theatre, talks) who need to find an upcoming event, book seats, and later review or cancel what they booked.
- **Secondary: admins.** People keeping the programme accurate who create, edit, and delete events and add seats. Confirmed by the user (interview, this init): attendee first, admin second.

## Product Purpose

Turnstile is a full-stack event ticket booking system built as the Incubyte TDD assessment deliverable. Attendees browse upcoming events, search and filter them, book a number of tickets, and manage their bookings in "My Bookings"; admins manage the whole programme.

Confirmed framing (interview, this init): **assessment app first.** Success means the assessment requirements are met correctly and demonstrably — the real user journeys work end to end (register/login → browse/search → book → cancel; admin create/edit/delete/add-seats), seat and booking rules hold under the automated test suites, and a reviewer can set the project up, run the tests, and see the seeded screenshots.

## Positioning

The mechanism a neighbouring booking UI could not truthfully copy is rule-enforced booking correctness, proven by tests rather than asserted in copy:

- Event codes are unique (trimmed, stored uppercase); duplicates on create or update are rejected with a clear error.
- Ticket quantities must be whole numbers ≥ 1 and never exceed seats available; invalid requests are rejected and **do not change seat availability**.
- Past events cannot be booked, and sold-out events cannot be booked from the UI.
- Every booking stores the user, event, ticket count, total price snapshots at booking time (event price × tickets; money stored as integer cents in the database, exposed in major units by the API), booking timestamp, and status (confirmed/cancelled).
- Seat decrements are atomic under concurrent booking requests (conditional update inside a transaction; proven by 20 parallel bookings against 5 seats).
- Cancellation is owner-only, before the event starts, exactly once, restores the booked seats, and retains the cancelled booking in history. Deleting an event that has any booking is refused (`409 EVENT_HAS_BOOKINGS`).

## Operating Context

- Web SPA (React + Vite + Tailwind) talking over HTTP/JSON with JWT bearer tokens to an Express/TypeScript API backed by PostgreSQL via Prisma. Roles are `USER` and `ADMIN`; admin-only operations are guarded in both the API and the UI.
- Attendee workflow: register/login → dashboard of upcoming events → search/filter by name, venue, category, date range, and price range → choose ticket quantity in the booking dialog → see the booking under My Bookings → cancel an eligible booking before the event starts.
- Admin workflow: sign in → create/edit/delete events (unique event code; delete blocked when bookings exist) → add seats (whole numbers ≥ 1).
- Evaluation context: local setup with Docker PostgreSQL (`docker compose up -d`, port 5433 for tests), seeded admin via `npm run seed:admin`, backend/frontend test suites, Playwright E2E journeys against a seeded local stack, and screenshots regenerated from that stack.

## Capabilities and Constraints

Confirmed capabilities:

- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`; bcrypt-hashed passwords, JWT tokens, role-based access.
- Events (authenticated): list upcoming events, `GET /api/events/search`, event detail (past events included for detail/admin views as implemented); admin-only create, update, delete, and `POST /api/events/:id/add-seats`.
- Bookings (authenticated): `POST /api/events/:id/book` with `{ "tickets": n }`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel` (owner only).
- Frontend: registration/login forms, upcoming-events dashboard, search/filter UI, book button disabled when sold out or already started, My Bookings with cancel on eligible bookings, admin forms/UI for event CRUD and add-seats, and loading, empty, success, and error states.

Constraints and terminology:

- "Event code" is the unique serial for an event; "seats available" is the remaining bookable quantity; a booking's status is confirmed or cancelled, and cancelled bookings remain in history.
- Out of scope by the assessment design (recorded limitations, not missing requirements): no payments, no email notifications, and no assigned-seat selection — bookings reserve a quantity of seats.
- Consistent API error envelope: `{ "error": { "code": "...", "message": "..." } }`.
- Undecided / not claimed: no formal WCAG level is claimed (see Accessibility); the optional live deployment is not included — the seeded E2E stack is the reproducible demo environment. No testimonials, pricing claims, or deployment claims exist in the repository and none should be invented.

## Brand Commitments

- Product name: **Turnstile**. Existing visual identity is recorded in `docs/DESIGN.md` (the visual authority); this file records product truth only and does not extend that design system.
- Voice in confirmed copy: states are named in plain words (e.g. sold out, cancelled), errors say what failed and the next step without apologising, and statuses are never carried by colour alone.

## Evidence on Hand

- `Event Ticket Booking System Incubyte Assessment.md` — source requirements and business rules.
- `README.md` — features, architecture, setup (backend and frontend), API summary, screenshots, limitations, and the mandatory "My AI Usage" section.
- `TEST_REPORT.md` (12 December 2026) — 81 backend tests passed, 48 frontend tests passed, 2 Playwright E2E journeys passed, 1 screenshot spec passed; honest gaps recorded (contrast not automated in a real browser, no load testing at scale).
- Public repository `DPC1012/event-ticket-booking-system` — CI run completed successfully (Backend, Frontend, and E2E jobs).
- `docs/screenshots/01-login.png` … `09-add-seats-dialog.png` — captured from the seeded E2E stack.
- `docs/DESIGN.md` — incumbent design notes (left untouched by init).
- `docs/superpowers/specs/2026-12-12-event-ticket-booking-design.md` and `docs/superpowers/plans/2026-12-12-event-ticket-booking.md` — approved design and implementation plan.
- `prompts/` — raw AI session exports preserved as exported, per the assessment.
- Absences: no payments/email/seat-map functionality, no deployed live URL, and no testimonials, benchmarks, or press — do not fabricate these.

## Product Principles

1. **Never oversell, never corrupt seats.** Invalid booking or cancellation requests must leave seat availability unchanged; valid ones change it exactly once.
2. **Boundaries are enforced where the data lives.** Ownership, admin-only actions, event-start deadlines, and unique event codes are enforced by the API/business rules, not only hidden in the UI.
3. **History is preserved.** Cancelled bookings stay visible with their status; a refused delete keeps the programme and its bookings intact.
4. **Prove it in a real browser/stack.** Green unit tests alone are not enough — journeys, screenshots, and concurrency behaviour are verified against the running system.

## Accessibility & Inclusion

Confirmed commitment (interview, this init): **best-effort as built — no formal WCAG level claimed.**

Implemented evidence in the repository: axe-core checks (all rules except `color-contrast`, unreliable under jsdom) pass for login, register, dashboard, my-bookings, and admin pages; skip link; visible focus rings; accessible dialogs (focus trap, Escape close, focus return); `prefers-reduced-motion` support; tap targets of at least 44px; status conveyed by words, never colour alone. Known gap: contrast was reviewed by token choice rather than browser-based automation.
