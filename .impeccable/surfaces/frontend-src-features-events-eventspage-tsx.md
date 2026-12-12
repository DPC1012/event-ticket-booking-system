---
version: 1
slug: "frontend-src-features-events-eventspage-tsx"
primary_target: "frontend/src/features/events/EventsPage.tsx"
related_targets: ["frontend/src/App.tsx","frontend/src/index.css","frontend/src/pages/LoginPage.tsx","frontend/src/features/bookings/MyBookingsPage.tsx","frontend/src/features/admin/AdminEventsPage.tsx"]
---

# Turnstile — surface brief (whole app)

- Scope: entire web SPA — auth, What's on dashboard, booking dialog, My Bookings, admin programme.
- Mode: Operate. Audience: attendees first (find a night out, book, cancel), admins second.
- Job: register/login → browse/search/filter upcoming events → book seats → review/cancel in My Bookings; admin CRUD + add-seats.
- Proof: rule-enforced booking correctness (unique codes, atomic seat decrement, owner-only pre-start cancellation) visible in UI states and proven by backend/frontend/E2E suites.
- Constraints: PRODUCT.md product truth; docs/DESIGN.md is the visual authority (established world, inherit — do not replace); code-led build (.impeccable/config.json buildPath=code); no payments/email/seat-map; statuses in words, never colour alone; no formal WCAG claim.

## Direction contract

- THESIS: Every event is a ticket stub — spine serial, perforation, punched notches — proving this is the front door to a small venue, and refusing the generic SaaS card grid.
- OWN-WORLD: Midnight frames, cool paper ground, flamingo reserved for booking action, butter for facts; Bricolage Grotesque display + IBM Plex Sans body; hairlines, no drop shadows except dialog; recognizable with content removed.
- STORY: Attendee finds a night, checks price/seats stated once, books a quantity, sees it under My Bookings, cancels before start with seats restored; admin keeps the programme accurate. States named in plain words: Sold out, Started, Cancelled.
- FIRST VIEWPORT: Midnight header (wordmark, What's on, Your tickets, user, exit); "What's on" heading with live count; sticky filter rail left; two-column stub grid right; Book seats anchored bottom-right of each stub; filters collapse behind disclosure on mobile.
- FORM: seed: none (pinned) — "Build the approved design" with docs/DESIGN.md heading "Identity: the ticket stub"; direction pinned whole, no concept roll.
- FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
