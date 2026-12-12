# Turnstile — design notes

Turnstile is the booking front door for a small venue programme: concerts, comedy, theatre, talks. The people using it want one thing first — find a night out and get seats — then manage what they booked. Admins keep the programme accurate.

## Identity: the ticket stub

Every event in the product is a ticket, not a generic card. Cards carry a coloured spine with the event code set vertically like a serial number, a perforation line, and a circular notch. A sold-out event has its notch punched out. A cancelled booking is stamped and greyed like a voided ticket. The stub is the one memorable element; everything around it stays quiet.

## Tokens

| Token | Hex | Use |
| --- | --- | --- |
| `--color-midnight` | `#0F3D3E` | Header, footer, primary text on paper, primary button |
| `--color-paper` | `#F3F2ED` | Page background, card body |
| `--color-ink` | `#16211F` | Body text, headings |
| `--color-flamingo` | `#E85D75` | Booking actions, focus rings, live accents |
| `--color-butter` | `#F2C14E` | Text selection |
| `--color-line` | `#D8D5CC` | Hairline borders, perforations, dividers |

Derived tints are mixed from these, never invented: `midnight/8` for hover washes, `ink/60` for secondary text, `flamingo/12` for error surfaces.

## Type

- Display and headings: **Bricolage Grotesque** (600/700). Wide, slightly eccentric, reads like a venue poster rather than a SaaS landing page.
- Body and UI: **IBM Plex Sans** (400/500/600). Clear at small sizes, has enough character to avoid the system-ui default.
- No monospace labels, no tracked-out all-caps eyebrows. Event codes are uppercase because they are serials, not decoration.

Scale: 40/32/24/20 for display and headings, 16 body, 14 secondary, 12 metadata. Body line-height 1.55; serif rules do not apply because there is no serif.

## Layout

A 12-column container, max width 1180px, left-aligned throughout. Events use a sticky 3-column filter rail and a 2-column stub grid (1 column below 900px, filters behind a disclosure). Numbers — day of month, prices, seat counts — are right-aligned so they line up down the grid.

```
┌────────────────────────────────────────────────────────────┐
│ TURNSTILE      What's on   Your tickets        Ada  [exit] │ midnight
├──────────────┬─────────────────────────────────────────────┤
│ Search       │ What's on                    12 nights      │
│ Venue        │ ┌────────────────┐ ┌────────────────┐       │
│ Category     │ │▌ AUG 14       │ │▌ AUG 22       │       │
│ Dates        │ │  Summer Night  │ │  Winter Gala   │       │
│ Price        │ │  Grand Hall    │ │  City Hall     │       │
│ [Reset]      │ │  $25.50  [Book]│ │  $50.00  [Book]│       │
│              │ └────────────────┘ └────────────────┘       │
└──────────────┴─────────────────────────────────────────────┘
```

The stub card: a 10px midnight spine on the left with the code rotated 90°, a dashed perforation at the spine boundary, then name, venue and date (stated once), category as plain text, price, seats, and the Book button anchored to the bottom. Notches sit on the perforation line at the top and bottom edges. Auth pages are a wordmark bar plus the form only — no marketing panel, tagline, or intro copy. Page headings carry no intro paragraph; each fact is stated once, next to the control it belongs to (seat availability lives in the booking field hint, not repeated in the dialog header).

Your tickets: full-width stubs stacked with 12px gaps. Cancelled stubs lose the spine colour, gain a rotated "Cancelled" stamp, and keep their history.

Admin: same shell, denser rows, no ornament. The programme is a table of facts; the stub language stays only in the event code chip.

## Motion

One orchestrated moment: event stubs settle in with a 40ms stagger on first load. Dialogs rise 12px and fade in 160ms. Buttons change colour in 120ms. Everything collapses to no motion under `prefers-reduced-motion: reduce`. No hover lift on cards; hover is a background wash and cursor change only.

## Principles

1. The stub is the identity. One notch, one spine, one perforation — no other card chrome.
2. Midnight frames, paper holds content, flamingo is reserved for the action of booking. Butter only reports facts (seats, prices).
3. Type does the hierarchy work; no decorative badges, gradients, or icon rows.
4. Every state is named in plain words: "Sold out", "Started", "Cancelled", "No events match these filters", "Could not load events. Try again."
5. Quiet chrome: hairline borders, no drop shadows except the paper-stack shadow on the floating dialog.
6. Mobile is not a shrunken desktop: filters collapse, stubs keep their spine, tap targets stay at least 44px.

## Copy

- Page title: "What's on" (not "Explore events").
- Primary action: "Book seats"; dialog confirms "Book {n} seats".
- Empty searches: "No events match these filters. Try fewer filters."
- Errors: state what failed and the next step, without apologising.
- Cancelled bookings: "Cancelled" stamp plus "Seats returned to the pool."

## Review against the brief

Checked for the common generated defaults: no warm cream + serif + terracotta cluster (paper is cool neutral, type is sans), no near-black + acid-green, no broadsheet hairline grid, no uniform rounded-card kit (stubs have an asymmetric spine and perforation), no all-caps eyebrows, no middle-dot metadata strings, no arrow-suffixed buttons. The single aesthetic risk — rotated serial codes and punched notches — is grounded in the actual object being sold: a ticket. Semantic status colours are separate from the palette accents; error surfaces are flamingo tint, success is midnight text on a butter tint, never colour alone (all statuses carry a word).
