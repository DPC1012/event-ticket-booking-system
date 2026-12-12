# Event Ticket Booking System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deliver the complete Incubyte Event Ticket Booking System: a tested Express/Prisma/PostgreSQL API and a polished React/Tailwind SPA, with CI, documentation, and honest AI history.

**Architecture:** Separate `backend/` and `frontend/` npm projects. The backend layers pure domain rules, application services, Prisma repositories, and HTTP routes. JWT auth with USER/ADMIN roles. Bookings use a single conditional `UPDATE ... WHERE seatsAvailable >= tickets` inside a transaction to prevent overselling. Development uses Neon PostgreSQL; tests use local Postgres in Docker.

**Tech Stack:** Node 24, TypeScript (strict), Express 5, Prisma, PostgreSQL 16, Zod, JWT (`jsonwebtoken`), `bcryptjs`, Vitest, Supertest; React 19, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, MSW, Playwright; GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-12-event-ticket-booking-design.md`

## Global Constraints

- The assessment file `Event Ticket Booking System Incubyte Assessment.md` is the source of truth. Never skip a requirement.
- TDD every task: write the failing test, run it and see it fail for the expected reason, implement the minimum, run it green, then commit. Use the `test-driven-development`/`tdd` skill.
- Every commit ends with two blank lines and exactly:
  `Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>`
- Node 24, TypeScript `strict: true`, ESM-compatible imports, no `any` unless unavoidable.
- Backend base path `/api`. JSON only. Auth header `Authorization: Bearer <jwt>`.
- Success envelopes: auth `{ user, token }`; single event `{ event }`; event list `{ events }`; single booking `{ booking }`; booking list `{ bookings }`; health `{ status: 'ok' }`; delete `{ message }`.
- Error envelope: `{ error: { code, message, details? } }`. Status map: 400 validation, 401 auth, 403 permission, 404 missing, 409 state conflict.
- Money is integer cents in the database (`ticketPriceCents`, `totalPriceCents`). The API accepts/returns major-unit `ticketPrice` and `totalPrice` with at most two decimals.
- UTC timestamps everywhere. Compare with `new Date()` on the server.
- Event codes are trimmed and uppercased before storage and comparison.
- Passwords: bcrypt, cost 12 (`BCRYPT_ROUNDS=4` in tests), minimum 8 chars, maximum 72 bytes.
- JWT: HS256, `sub` = user id, `role`, 24h default. `JWT_SECRET` minimum 32 chars.
- Tests use `TEST_DATABASE_URL` only. Never run a test against `DATABASE_URL`.
- Integration tests run sequentially (`fileParallelism: false`) and reset tables before each test.
- No secret, Neon URL, or password is committed. Only `.env.example` is tracked.
- `.env` files, `node_modules`, `dist`, `coverage`, Playwright reports, and tool skill directories are gitignored.
- Every task ends with a commit. Do not claim a test passes without showing the command output.
- Commit `backend/package-lock.json` and `frontend/package-lock.json`; CI uses `npm ci`.
- `tsconfig.json` includes `src`, `prisma`, `scripts`, and `tests` for typechecking; `tsconfig.build.json` includes only `src` and is used by `npm run build`.

## Review Focus

These are the failure modes most likely to bite a real user; each must be pinned by a test in the task that owns the code.

1. Two users booking the last seats at the same time must not oversell. (Task 10, Task 12)
2. Cancelling another user's booking must not reveal or mutate it. (Task 11)
3. Invalid ticket counts — 0, negative, fractional, string, missing, huge — must be rejected without changing seats. (Task 10)
4. An event that starts between page load and submit must be rejected server-side and disabled client-side. (Task 10, Task 15, Task 16)
5. Duplicate event codes differing only by case or surrounding whitespace must be rejected on create and update. (Task 6, Task 8)

Additional pinned edges: cancelling twice restores seats once (Task 11), cancelled bookings stay visible (Task 11), expired/invalid JWTs and non-admin writes are denied (Task 4, Task 6), and deleting an event that has cancelled bookings is refused (Task 8).

---

## File Structure

```
/
  .github/workflows/ci.yml
  .gitignore
  docker-compose.yml
  README.md
  TEST_REPORT.md
  docs/
    DESIGN.md
    screenshots/
    superpowers/specs/2026-12-12-event-ticket-booking-design.md
    superpowers/plans/2026-12-12-event-ticket-booking.md
  prompts/
  backend/
    package.json
    tsconfig.json
    vitest.config.ts
    eslint.config.js
    .env.example
    prisma/schema.prisma
    prisma/seed.ts
    prisma/migrations/
    scripts/e2e-server.ts
    src/
      app.ts
      server.ts
      container.ts
      config/env.ts
      domain/errors.ts
      domain/money.ts
      domain/eventRules.ts
      domain/bookingRules.ts
      application/ports.ts
      application/authService.ts
      application/eventService.ts
      application/bookingService.ts
      infrastructure/prisma/client.ts
      infrastructure/prisma/userRepository.ts
      infrastructure/prisma/eventRepository.ts
      infrastructure/prisma/bookingRepository.ts
      infrastructure/security/password.ts
      infrastructure/security/jwt.ts
      infrastructure/seed/adminSeed.ts
      interfaces/http/middleware/auth.ts
      interfaces/http/middleware/errorHandler.ts
      interfaces/http/validation.ts
      interfaces/http/schemas/auth.ts
      interfaces/http/schemas/event.ts
      interfaces/http/schemas/booking.ts
      interfaces/http/routes/auth.ts
      interfaces/http/routes/events.ts
      interfaces/http/routes/bookings.ts
      interfaces/http/routes/index.ts
    tests/
      globalSetup.ts
      setup.ts
      helpers/db.ts
      helpers/factories.ts
      integration/*.test.ts
      unit/*.test.ts
  frontend/
    package.json
    vite.config.ts
    playwright.config.ts
    .env.example
    src/
      main.tsx
      App.tsx
      index.css
      api/client.ts
      api/types.ts
      api/auth.ts
      api/events.ts
      api/bookings.ts
      auth/AuthContext.tsx
      auth/ProtectedRoute.tsx
      auth/AdminRoute.tsx
      components/*
      features/events/*
      features/bookings/*
      features/admin/*
      pages/*
      layout/AppLayout.tsx
      lib/format.ts
      lib/queryClient.ts
      test/setup.ts
      test/server.ts
    e2e/*.spec.ts
```

---

## Task 1: Repository hygiene, backend scaffold, health check

**Files:**
- Create: `.gitignore`, `README.md` (skeleton), `backend/package.json`, `backend/tsconfig.json`, `backend/tsconfig.build.json`, `backend/vitest.config.ts`, `backend/eslint.config.js`, `backend/.env.example`, `backend/src/config/env.ts`, `backend/src/domain/errors.ts`, `backend/src/interfaces/http/middleware/errorHandler.ts`, `backend/src/interfaces/http/routes/index.ts`, `backend/src/app.ts`, `backend/src/server.ts`, `backend/tests/setup.ts`, `backend/tests/globalSetup.ts` (empty placeholder), `backend/tests/integration/health.test.ts`

**Interfaces:**
- Produces: `AppError` with `status`, `code`, `message`, `details`; `errors.validation/unauthorized/forbidden/notFound/conflict`; `createApp(): Express`; `app`; `env`.

- [ ] **Step 1: Write the failing health test**

`backend/tests/integration/health.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';

describe('GET /health', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('returns the JSON error envelope for unknown routes', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `cd backend; npm test -- tests/integration/health.test.ts`
Expected: FAIL because `src/app` does not exist.

- [ ] **Step 3: Create the scaffold**

- `backend/package.json` scripts: `dev: tsx watch src/server.ts`, `build: tsc -p tsconfig.json`, `start: node dist/server.js`, `test: vitest run`, `test:coverage: vitest run --coverage`, `lint: eslint .`, `typecheck: tsc --noEmit`, `prisma:generate: prisma generate`, `prisma:migrate: prisma migrate dev`, `prisma:deploy: prisma migrate deploy`, `seed:admin: tsx prisma/seed.ts`.
- Dependencies: `express`, `cors`, `helmet`, `dotenv`, `zod`, `jsonwebtoken`, `bcryptjs`, `@prisma/client`. Dev: `typescript`, `tsx`, `vitest`, `@vitest/coverage-v8`, `supertest`, `@types/node`, `@types/express`, `@types/cors`, `@types/jsonwebtoken`, `@types/supertest`, `eslint`, `@eslint/js`, `typescript-eslint`, `globals`, `prisma`.
- `tsconfig.json`: `target ES2022`, `module commonjs` (simplest with Prisma and tsx), `strict`, `esModuleInterop`, `outDir dist`, include `src`, `prisma`, `scripts`, `tests`.
- `tsconfig.build.json`: extends `tsconfig.json`, `rootDir: src`, include only `src`.
- `vitest.config.ts`: node environment, `setupFiles: ['./tests/setup.ts']`, `globalSetup: ['./tests/globalSetup.ts']`, `fileParallelism: false`, `testTimeout: 20000`, v8 coverage.
- `tests/globalSetup.ts`: placeholder `export default function () {}` (filled in Task 2).
- `tests/setup.ts`: `import 'dotenv/config'`; if `TEST_DATABASE_URL` is set, set `DATABASE_URL` and `DIRECT_URL` to it; otherwise set a dummy `postgresql://postgres:postgres@localhost:5433/incubyte_test`; set `JWT_SECRET` fallback to a 32+ char test secret and `BCRYPT_ROUNDS=4`.
- `src/interfaces/http/routes/index.ts`: a router with `GET /health` returning `{ status: 'ok' }`; mounted at `/api` from `app.ts`. `app.ts` also exposes `GET /health` for CI/Playwright convenience.
- `src/config/env.ts`: Zod schema over `process.env` with `NODE_ENV`, `PORT`, `DATABASE_URL`, `DIRECT_URL` (optional), `TEST_DATABASE_URL` (optional), `JWT_SECRET` min 32, `JWT_EXPIRES_IN` default `24h`, `CORS_ORIGIN` default `http://localhost:5173`, `BCRYPT_ROUNDS` default 12, `ADMIN_EMAIL` optional, `ADMIN_PASSWORD` optional, `ADMIN_NAME` default `Admin`. Export `env = schema.parse(process.env)`.
- `src/domain/errors.ts`: `AppError` and the `errors` helpers with the status/code map from Global Constraints.
- `src/interfaces/http/middleware/errorHandler.ts`: `notFoundHandler` and `errorHandler`. Map `AppError`, `ZodError` → 400 `VALIDATION_ERROR`, malformed JSON `SyntaxError` → 400, everything else → 500 `INTERNAL_ERROR` with a generic message. Log unexpected errors.
- `src/app.ts`: `createApp()` adds `helmet()`, `cors({ origin: env.CORS_ORIGIN })`, `express.json()`, `GET /health`, the `/api` router placeholder, `notFoundHandler`, `errorHandler`. Export `app = createApp()`.
- `src/server.ts`: `app.listen(env.PORT, ...)`.
- `.gitignore` at root: `node_modules/`, `dist/`, `coverage/`, `.env`, `.env.*`, `!.env.example`, `playwright-report/`, `test-results/`, `.agent/`, `.agents/`, `.claude/`, `.gemini/`, `.impeccable/`, `.opencode/`, `*.log`.
- `README.md`: title, one-paragraph description, placeholder setup sections to be filled in Task 22.
- `.env.example`: all env keys with placeholder values, including `DIRECT_URL` and `TEST_DATABASE_URL`.

- [ ] **Step 4: Run the test and verify it passes**

Run: `cd backend; npm test -- tests/integration/health.test.ts`
Expected: 2 passing tests.

- [ ] **Step 5: Typecheck and lint**

Run: `cd backend; npm run typecheck; npm run lint`
Expected: both clean.

- [ ] **Step 6: Commit**

```bash
git add .gitignore README.md AGENTS.md "Event Ticket Booking System Incubyte Assessment.md" skills-lock.json docs backend
git commit -m "chore: scaffold backend with health check and error envelope" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 2: PostgreSQL foundation, Prisma schema, and test database

**Files:**
- Create: `docker-compose.yml`, `backend/prisma/schema.prisma`, `backend/src/infrastructure/prisma/client.ts`, `backend/tests/globalSetup.ts`, `backend/tests/helpers/db.ts`, `backend/tests/integration/db.test.ts`
- Modify: `backend/.env.example`, `backend/tests/setup.ts`, `backend/package.json`

**Interfaces:**
- Produces: Prisma models `User`, `Event`, `Booking`; enums `Role`, `BookingStatus`; `prisma` client; `resetDatabase()`.

- [ ] **Step 1: Start the local test database**

Create `docker-compose.yml` with `postgres:16`, user/password `postgres`, database `incubyte_test`, port `5433:5432`, and a `pg_isready` healthcheck. Run:
`docker compose up -d`
Expected: container healthy.

- [ ] **Step 2: Create `backend/.env` from the user-supplied Neon URL**

`backend/.env` is gitignored. Set:
- `DATABASE_URL` = the supplied Neon **pooled** URL with `pgbouncer=true` appended.
- `DIRECT_URL` = the same Neon URL without `-pooler` in the host (used by Prisma Migrate).
- `TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5433/incubyte_test?schema=public`
- `JWT_SECRET` = a random 32+ char string.
- `BCRYPT_ROUNDS=12`, `PORT=3000`, `CORS_ORIGIN=http://localhost:5173`.
- Leave `ADMIN_EMAIL`/`ADMIN_PASSWORD` for the user to fill.

Do not print the Neon password in any tracked file, commit, or plan.

- [ ] **Step 3: Write the failing database smoke test**

`backend/tests/integration/db.test.ts`:
```ts
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';

async function expectEmpty(): Promise<void> {
  expect(await prisma.user.count()).toBe(0);
  expect(await prisma.event.count()).toBe(0);
  expect(await prisma.booking.count()).toBe(0);
}

describe('database foundation', () => {
  beforeEach(resetDatabase);

  it('connects to the test database and starts empty', async () => {
    await expectEmpty();
  });
});
```

- [ ] **Step 4: Run the test and verify it fails**

Run: `cd backend; npm test -- tests/integration/db.test.ts`
Expected: FAIL — schema/client/migrations missing.

- [ ] **Step 5: Create the schema, client, migration, and test setup**

- `prisma/schema.prisma`: datasource `postgresql` with `url = env("DATABASE_URL")` and `directUrl = env("DIRECT_URL")`; generator `prisma-client-js`; enums `Role { USER ADMIN }`, `BookingStatus { CONFIRMED CANCELLED }`; models exactly as the design: `User` (uuid id, name, unique email, passwordHash, role, createdAt, bookings), `Event` (uuid id, unique code, name, venue, category, dateTime timestamptz, `ticketPriceCents Int`, `seatsAvailable Int`, timestamps, bookings, index on dateTime), `Booking` (uuid id, userId/eventId with `onDelete: Restrict`, tickets, `totalPriceCents Int`, bookedAt, status, relations, indexes).
- `src/infrastructure/prisma/client.ts`: `export const prisma = new PrismaClient()`.
- `tests/globalSetup.ts`: replace the placeholder. Load dotenv, require `TEST_DATABASE_URL`, run `npx prisma migrate deploy` with `DATABASE_URL` and `DIRECT_URL` set to the test URL.
- `tests/helpers/db.ts`: `resetDatabase()` deletes bookings, events, users in that order via the shared `prisma`.
- Generate the migration against Neon: `cd backend; npx prisma migrate dev --name init`. Commit the generated `prisma/migrations/` folder. If Prisma cannot create a shadow database on Neon, generate the SQL with `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script` into `prisma/migrations/0001_init/migration.sql`, and use `prisma migrate deploy` thereafter.
- Update `backend/package.json` with the Prisma scripts from Task 1 and add `prisma` dev dependency if not already installed.

- [ ] **Step 6: Run the test and verify it passes**

Run: `cd backend; docker compose up -d; npm test -- tests/integration/db.test.ts`
Expected: global setup applies migrations to `incubyte_test`; 1 passing test.

- [ ] **Step 7: Commit**

```bash
git add docker-compose.yml backend
git commit -m "feat(db): add postgres, prisma schema, and test database setup" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 3: Registration endpoint

**Files:**
- Create: `backend/src/interfaces/http/schemas/auth.ts`, `backend/src/infrastructure/security/password.ts`, `backend/src/application/ports.ts`, `backend/src/infrastructure/prisma/userRepository.ts`, `backend/src/application/authService.ts`, `backend/src/interfaces/http/routes/auth.ts`, `backend/src/interfaces/http/routes/index.ts`, `backend/src/container.ts`, `backend/tests/helpers/factories.ts`, `backend/tests/integration/auth.register.test.ts`
- Modify: `backend/src/app.ts`

**Interfaces:**
- Produces: `UserRepository` port; `AuthService.register(input): Promise<{ user: PublicUser; token: string }>`; `hashPassword/verifyPassword`; `POST /api/auth/register`; test helper `registerUser()`.

- [ ] **Step 1: Write the failing registration tests**

`backend/tests/integration/auth.register.test.ts`:
```ts
import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/infrastructure/prisma/client';
import { resetDatabase } from '../helpers/db';
import { registerUser } from '../helpers/factories';

describe('POST /api/auth/register', () => {
  beforeEach(resetDatabase);

  it('creates a user and returns a token without the password hash', async () => {
    const { res, email } = await registerUser({ name: 'Ada', email: 'ada@test.dev' });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Ada', email, role: 'USER' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(typeof res.body.token).toBe('string');
    expect(await prisma.user.count()).toBe(1);
  });

  it('rejects a duplicate email case-insensitively', async () => {
    await registerUser({ email: 'ada@test.dev' });
    const res = await request(app).post('/api/auth/register').send({ name: 'Ada 2', email: 'ADA@test.dev', password: 'Password123!' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(await prisma.user.count()).toBe(1);
  });

  it('rejects invalid input with a validation error and creates nothing', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: '', email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await prisma.user.count()).toBe(0);
  });
});
```

- [ ] **Step 2: Run and verify failure**

Run: `cd backend; npm test -- tests/integration/auth.register.test.ts`
Expected: FAIL because the route/helpers do not exist.

- [ ] **Step 3: Implement registration**

- `schemas/auth.ts`: `registerSchema` (name 1–100 trimmed, email valid trimmed, password 8–72), `loginSchema` (used Task 4).
- `password.ts`: `hashPassword(password, rounds)`, `verifyPassword(password, hash)` using `bcryptjs`.
- `application/ports.ts`: `UserRecord`, `PublicUser`, `UserRepository` (`findByEmail`, `findById`, `create`, `upsertAdmin`).
- `infrastructure/prisma/userRepository.ts`: Prisma implementation; map Prisma `P2002` to `errors.conflict('EMAIL_TAKEN', ...)`.
- `src/infrastructure/security/jwt.ts`: `signToken({ sub, role })` and `verifyToken(token)` using `jsonwebtoken` and `env.JWT_SECRET`/`env.JWT_EXPIRES_IN`.
- `application/authService.ts`: `register` lowercases/trims email, checks existing, hashes, creates, signs a token, returns public user + token.
- `interfaces/http/validation.ts`: `parseBody(schema, req)`/`parseQuery(schema, req)` that throw `errors.validation` on failure.
- `routes/auth.ts`: `POST /register` parses body, calls `authService.register`, returns 201.
- `routes/index.ts`: mount `/auth`, add `/health`.
- `container.ts`: construct repositories/services once.
- `app.ts`: use the router.
- `tests/helpers/factories.ts`: `registerUser(overrides)` posts to `/api/auth/register` with a unique email and returns `{ res, email, password, token, user }`; `createAdminToken()` creates an ADMIN user directly with `hashPassword(…, 4)` and returns `signToken({ sub, role: 'ADMIN' })`; `createEvent(token, overrides)` posts an event and returns `{ res, body, event }`.

- [ ] **Step 4: Run and verify green**

Run: `cd backend; npm test -- tests/integration/auth.register.test.ts`
Expected: 3 passing tests.

- [ ] **Step 5: Commit**

```bash
git add backend
git commit -m "feat(auth): add user registration with hashed passwords and jwt" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 4: Login, current user, and auth middleware

**Files:**
- Create: `backend/src/interfaces/http/middleware/auth.ts`, `backend/tests/integration/auth.login.test.ts`, `backend/tests/integration/auth.me.test.ts`
- Modify: `backend/src/application/authService.ts`, `backend/src/interfaces/http/routes/auth.ts`

**Interfaces:**
- Produces: `POST /api/auth/login`, `GET /api/auth/me`; `requireAuth`, `requireAdmin`, `AuthRequest` type.

- [ ] **Step 1: Write the failing login and me tests**

`auth.login.test.ts`: valid credentials → 200 with token and user; wrong password → 401 `UNAUTHORIZED`; unknown email → 401 `UNAUTHORIZED` (same generic message).
`auth.me.test.ts`: valid token → 200 `{ user }`; missing token → 401; malformed/expired token → 401.

- [ ] **Step 2: Run and verify failures**

Run: `cd backend; npm test -- tests/integration/auth.login.test.ts tests/integration/auth.me.test.ts`
Expected: FAIL — routes/middleware missing.

- [ ] **Step 3: Implement login, me, and middleware**

- `authService.login`: lowercase email, find user, `verifyPassword`, generic 401 on either failure, return public user + token.
- `authService.me`: find by id, 401 if missing, return public user.
- `middleware/auth.ts`: `requireAuth` parses `Bearer`, `verifyToken`, attaches `{ id, role }`; `requireAdmin` returns 403 unless `role === 'ADMIN'`.
- `routes/auth.ts`: `POST /login`, `GET /me` with `requireAuth`.

- [ ] **Step 4: Run and verify green**

Run: `cd backend; npm test -- tests/integration/auth.login.test.ts tests/integration/auth.me.test.ts`
Expected: all passing.

- [ ] **Step 5: Commit**

```bash
git add backend
git commit -m "feat(auth): add login, current user, and jwt guards" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 5: Admin seed

**Files:**
- Create: `backend/src/infrastructure/seed/adminSeed.ts`, `backend/prisma/seed.ts`, `backend/tests/integration/auth.adminSeed.test.ts`
- Modify: `backend/package.json`

**Interfaces:**
- Produces: `seedAdmin(client, { email, password, name, rounds })`; `npm run seed:admin`.

- [ ] **Step 1: Write the failing seed test**

`auth.adminSeed.test.ts`: run `seedAdmin(prisma, { email: 'admin@test.dev', password: 'AdminPass123!', name: 'Admin', rounds: 4 })`; login through the API → 200 with `role: 'ADMIN'`; running the seed again with a new password updates the same user (count stays 1) and the new password works.

- [ ] **Step 2: Run and verify failure**

Run: `cd backend; npm test -- tests/integration/auth.adminSeed.test.ts`
Expected: FAIL — `seedAdmin` missing.

- [ ] **Step 3: Implement the seed**

- `adminSeed.ts`: lowercase/trim email, hash password, `prisma.user.upsert` by email, update `{ name, passwordHash, role: 'ADMIN' }`, create with role `ADMIN`.
- `prisma/seed.ts`: load dotenv/env, require `ADMIN_EMAIL` and `ADMIN_PASSWORD`, call `seedAdmin`, log the email, disconnect.
- `package.json`: `seed:admin: tsx prisma/seed.ts`.

- [ ] **Step 4: Run and verify green**

Run: `cd backend; npm test -- tests/integration/auth.adminSeed.test.ts`
Expected: passing.

- [ ] **Step 5: Commit**

```bash
git add backend
git commit -m "feat(auth): add admin seed script" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 6: Event creation, money conversion, and admin RBAC

**Files:**
- Create: `backend/src/domain/money.ts`, `backend/src/domain/eventRules.ts`, `backend/src/infrastructure/prisma/eventRepository.ts`, `backend/src/application/eventService.ts`, `backend/src/interfaces/http/schemas/event.ts`, `backend/src/interfaces/http/routes/events.ts`, `backend/tests/unit/money.test.ts`, `backend/tests/unit/eventRules.test.ts`, `backend/tests/integration/events.create.test.ts`
- Modify: `backend/src/application/ports.ts`, `backend/src/interfaces/http/routes/index.ts`, `backend/src/container.ts`, `backend/src/app.ts`

**Interfaces:**
- Produces: `EventRepository` port; `EventService.create`; `POST /api/events`; `toCents/fromCents`; `normalizeEventCode`.

- [ ] **Step 1: Write the failing unit tests**

`money.test.ts`: `toCents(25.5) === 2550`, `toCents(0) === 0`, `toCents(25.555)` throws, `toCents(-1)` throws, `fromCents(2550) === 25.5`.
`eventRules.test.ts`: `normalizeEventCode('  gig-1 ') === 'GIG-1'`; `normalizeEventCode('Gig-1') === 'GIG-1'`.

- [ ] **Step 2: Write the failing creation tests**

`events.create.test.ts`:
- admin valid body → 201 `{ event }`, code uppercased/trimmed, `ticketPrice: 25.5`, seats available, no `ticketPriceCents` leak.
- user token → 403; no token → 401.
- duplicate code `gig-1` after creating `GIG-1` → 409 `DUPLICATE_EVENT_CODE`; event count unchanged.
- missing name → 400; negative price → 400; fractional-cent price `10.999` → 400; negative seats → 400; invalid date → 400; event count unchanged.

- [ ] **Step 3: Run and verify failure**

Run: `cd backend; npm test -- tests/unit/money.test.ts tests/unit/eventRules.test.ts tests/integration/events.create.test.ts`
Expected: FAIL — modules/routes missing.

- [ ] **Step 4: Implement**

- `money.ts`: `toCents(amount)` validates finite, non-negative, at most two decimals (`Math.round(amount * 100)` and a 1e-9 tolerance), returns integer cents; `fromCents(cents)` returns `cents / 100`; `totalCents(unitPriceCents, tickets)` multiplies.
- `eventRules.ts`: `normalizeEventCode`, `isEventUpcoming`, `assertSeatCount` (integer >= 0).
- `application/ports.ts`: add `EventRecord`, `NewEventInput`, `EventSearchFilters`, `EventRepository`.
- `prisma/eventRepository.ts`: `create` mapping `P2002` to `DUPLICATE_EVENT_CODE`; stubs for `findById/findUpcoming/findAll/findByCode/update/delete/addSeats/hasBookings` (implemented in later tasks).
- `eventService.ts`: `create(input)` normalizes code, converts price, calls repo, returns `toEventView`.
- `schemas/event.ts`: `createEventSchema` with `ticketPrice` validated to at most two decimals, `dateTime` ISO with timezone, `seatsAvailable` integer >= 0; export `updateEventSchema` and `addSeatsSchema` for later tasks.
- `routes/events.ts`: `POST /` with `requireAuth`, `requireAdmin`, parse body, call service, 201 `{ event }`.
- `container.ts`: wire `eventRepository` and `eventService`.
- `routes/index.ts`: mount `/events`.

- [ ] **Step 5: Run and verify green**

Run: `cd backend; npm test -- tests/unit/money.test.ts tests/unit/eventRules.test.ts tests/integration/events.create.test.ts`
Expected: all passing.

- [ ] **Step 6: Commit**

```bash
git add backend
git commit -m "feat(events): add admin event creation with unique codes and money conversion" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 7: Upcoming events, event detail, and search

**Files:**
- Modify: `backend/src/infrastructure/prisma/eventRepository.ts`, `backend/src/application/eventService.ts`, `backend/src/interfaces/http/schemas/event.ts`, `backend/src/interfaces/http/routes/events.ts`
- Create: `backend/tests/integration/events.list.test.ts`, `backend/tests/integration/events.search.test.ts`

**Interfaces:**
- Produces: `GET /api/events`, `GET /api/events/:id`, `GET /api/events/search`; `EventService.list(includePast)`, `search(filters)`, `getById(id)`.

- [ ] **Step 1: Write the failing list/detail tests**

`events.list.test.ts`:
- Seed a past event and two future events; `GET /api/events` as a user returns only future, sorted by `dateTime` ascending.
- `GET /api/events?includePast=true` as admin returns all three; as a user → 403.
- `GET /api/events/:id` returns a past event for an authenticated user; unknown id → 404; no token → 401.
- `GET /api/events/search` is not captured by `/:id` (returns the search envelope, not a 404 for id `search`).

- [ ] **Step 2: Write the failing search tests**

`events.search.test.ts`: create events with varied name/venue/category/date/price. Assert:
- `name=summer` matches case-insensitively and partially.
- `venue=hall` matches partially.
- `category=comedy` matches exactly case-insensitively.
- `dateFrom`/`dateTo` filter inclusively.
- `minPrice`/`maxPrice` filter on major-unit price.
- Combined filters intersect.
- Past events are excluded.
- All results sorted by `dateTime` ascending.

- [ ] **Step 3: Run and verify failures**

Run: `cd backend; npm test -- tests/integration/events.list.test.ts tests/integration/events.search.test.ts`
Expected: FAIL — routes/repo queries missing.

- [ ] **Step 4: Implement**

- Repository: `findById`; `findUpcoming(filters, now)` with `dateTime > now`, `findAll(filters)` without the lower bound; build a Prisma `where` with `contains` + `mode: 'insensitive'` for name/venue, case-insensitive equals for category, date bounds, price bounds in cents, `orderBy dateTime asc`.
- `eventService.list(includePast)`, `search(filters)` (convert min/max price to cents), `getById` (404 when missing).
- `schemas/event.ts`: `listEventsSchema` (`includePast` parsed from `'true'`/`'false'`) and `searchEventsSchema` with optional string filters, ISO dates, and numeric min/max price.
- `routes/events.ts`: declare `GET /search` before `GET /:id`; `GET /` rejects `includePast=true` for non-admins; `GET /:id` with `requireAuth`.

- [ ] **Step 5: Run and verify green**

Run: `cd backend; npm test -- tests/integration/events.list.test.ts tests/integration/events.search.test.ts`
Expected: all passing.

- [ ] **Step 6: Commit**

```bash
git add backend
git commit -m "feat(events): add upcoming listing, detail, and search filters" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 8: Event update and delete guard

**Files:**
- Modify: `backend/src/infrastructure/prisma/eventRepository.ts`, `backend/src/application/eventService.ts`, `backend/src/interfaces/http/routes/events.ts`
- Create: `backend/tests/integration/events.update.test.ts`, `backend/tests/integration/events.delete.test.ts`

**Interfaces:**
- Produces: `PUT /api/events/:id`, `DELETE /api/events/:id`; `EventService.update(id, input)`, `delete(id)`.

- [ ] **Step 1: Write the failing update tests**

`events.update.test.ts`:
- Admin updates name/venue/category/date/price/seats → 200 with the new values.
- Updating an event keeping its own code succeeds.
- Changing to another event's code (`gig-2` vs `GIG-2`) → 409 `DUPLICATE_EVENT_CODE`.
- User token → 403; unknown id → 404; empty body → 400; fractional-cent price → 400.

- [ ] **Step 2: Write the failing delete tests**

`events.delete.test.ts`:
- Delete an event with no bookings → 200, event gone.
- Delete an event with a confirmed booking → 409 `EVENT_HAS_BOOKINGS`, event and booking remain.
- Delete an event whose only booking is cancelled → 409 `EVENT_HAS_BOOKINGS`, event and cancelled booking remain.
- User token → 403; unknown id → 404.

- [ ] **Step 3: Run and verify failures**

Run: `cd backend; npm test -- tests/integration/events.update.test.ts tests/integration/events.delete.test.ts`
Expected: FAIL — routes missing.

- [ ] **Step 4: Implement**

- Repository `update`: map `P2002` to `DUPLICATE_EVENT_CODE`, `P2025` to 404.
- Repository `delete`: map `P2025` to 404.
- Repository `hasBookings`: count any booking for the event.
- `eventService.update`: require at least one field, normalize code, convert price if present; 404 if missing.
- `eventService.delete`: 404 if missing; 409 `EVENT_HAS_BOOKINGS` if `hasBookings`; otherwise delete.
- Routes: `PUT /:id` and `DELETE /:id` with `requireAuth`, `requireAdmin`.

- [ ] **Step 5: Run and verify green**

Run: `cd backend; npm test -- tests/integration/events.update.test.ts tests/integration/events.delete.test.ts`
Expected: all passing.

- [ ] **Step 6: Commit**

```bash
git add backend
git commit -m "feat(events): add admin update and guarded delete" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 9: Add seats

**Files:**
- Modify: `backend/src/infrastructure/prisma/eventRepository.ts`, `backend/src/application/eventService.ts`, `backend/src/interfaces/http/routes/events.ts`
- Create: `backend/tests/integration/events.addSeats.test.ts`

**Interfaces:**
- Produces: `POST /api/events/:id/add-seats`; `EventService.addSeats(id, seats)`.

- [ ] **Step 1: Write the failing tests**

`events.addSeats.test.ts`: admin adds 50 to an event with 100 → 200 with 150; seats 0 → 400; seats -5 → 400; seats 2.5 → 400; user token → 403; unknown event → 404. Seats unchanged on every invalid request.

- [ ] **Step 2: Run and verify failure**

Run: `cd backend; npm test -- tests/integration/events.addSeats.test.ts`
Expected: FAIL — route missing.

- [ ] **Step 3: Implement**

- Repository `addSeats`: `update` with `seatsAvailable: { increment: seats }`, map `P2025` to 404.
- `eventService.addSeats`: validate integer >= 1, 404 if missing.
- Route: `POST /:id/add-seats` with `requireAuth`, `requireAdmin`, `addSeatsSchema`.

- [ ] **Step 4: Run and verify green**

Run: `cd backend; npm test -- tests/integration/events.addSeats.test.ts`
Expected: passing.

- [ ] **Step 5: Commit**

```bash
git add backend
git commit -m "feat(events): add admin seat increments" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 10: Book tickets atomically

**Files:**
- Create: `backend/src/domain/bookingRules.ts`, `backend/src/infrastructure/prisma/bookingRepository.ts`, `backend/src/application/bookingService.ts`, `backend/src/interfaces/http/schemas/booking.ts`, `backend/tests/unit/bookingRules.test.ts`, `backend/tests/integration/bookings.create.test.ts`
- Modify: `backend/src/application/ports.ts`, `backend/src/interfaces/http/routes/events.ts`, `backend/src/container.ts`

**Interfaces:**
- Produces: `BookingRepository.bookAtomically`; `BookingService.book(userId, eventId, tickets)`; `POST /api/events/:id/book`; `BookingRecord`/`BookingView`.

- [ ] **Step 1: Write the failing unit tests**

`bookingRules.test.ts`: `assertValidTicketCount(1)` passes; `0`, `-1`, `1.5`, `NaN` throw `VALIDATION_ERROR`; `calculateTotalCents(2550, 2) === 5100`.

- [ ] **Step 2: Write the failing booking tests**

`bookings.create.test.ts` (use `registerUser` and `createEvent`):
- valid `{ tickets: 2 }` → 201 `{ booking }` with `status: 'CONFIRMED'`, `tickets: 2`, `totalPrice: 51`, `bookedAt`, `userId`; event seats drop by 2; one booking row.
- `tickets: 0`, `-1`, `1.5`, `'2'`, missing → 400 `VALIDATION_ERROR`; seats unchanged.
- `tickets` greater than seats → 409 `INSUFFICIENT_SEATS`; seats unchanged.
- past event → 409 `EVENT_STARTED`; seats unchanged.
- unknown event → 404; no token → 401.
- price snapshot: create event at 10, book 2 (total 20), update the event price to 99 directly with Prisma, then reload the booking with `prisma.booking.findUnique` and assert `totalPriceCents` is still 2000.

- [ ] **Step 3: Run and verify failures**

Run: `cd backend; npm test -- tests/unit/bookingRules.test.ts tests/integration/bookings.create.test.ts`
Expected: FAIL — modules/routes missing.

- [ ] **Step 4: Implement the atomic booking**

- `bookingRules.ts`: `assertValidTicketCount`, `calculateTotalCents`.
- `ports.ts`: `BookingRecord`, `BookTicketsInput`, `CancelBookingInput`, `BookingRepository`.
- `bookingRepository.bookAtomically`: inside `prisma.$transaction(async (tx) => {...})`:
  1. load event by id; 404 if missing;
  2. if `event.dateTime <= now` throw `EVENT_STARTED`;
  3. `tx.event.updateMany({ where: { id, seatsAvailable: { gte: tickets } }, data: { seatsAvailable: { decrement: tickets } } })`;
  4. if `count === 0` throw `INSUFFICIENT_SEATS`;
  5. create booking with `totalPriceCents = event.ticketPriceCents * tickets`, status `CONFIRMED`, include event;
  6. return the booking.
- `bookingService.book`: validate ticket count, call repo with `now: new Date()`, return `toBookingView`.
- `schemas/booking.ts`: `bookTicketsSchema = z.object({ tickets: z.number().int().min(1) })`.
- `routes/events.ts`: add `POST /:id/book` with `requireAuth`; parse `{ tickets }`, call `bookingService.book(req.user.id, req.params.id, tickets)`, return `201 { booking }`. The public path stays `/api/events/:id/book`.
- `container.ts`: wire booking repository/service.

- [ ] **Step 5: Run and verify green**

Run: `cd backend; npm test -- tests/unit/bookingRules.test.ts tests/integration/bookings.create.test.ts`
Expected: all passing.

- [ ] **Step 6: Commit**

```bash
git add backend
git commit -m "feat(bookings): add atomic ticket booking with price snapshot" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 11: My bookings and cancellation

**Files:**
- Modify: `backend/src/infrastructure/prisma/bookingRepository.ts`, `backend/src/application/bookingService.ts`, `backend/src/interfaces/http/routes/bookings.ts`, `backend/src/interfaces/http/routes/index.ts`
- Create: `backend/tests/integration/bookings.list.test.ts`, `backend/tests/integration/bookings.cancel.test.ts`

**Interfaces:**
- Produces: `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`; `BookingService.listMine`, `cancel`.

- [ ] **Step 1: Write the failing tests**

`bookings.list.test.ts`: two users each with bookings; `GET /api/bookings/me` returns only the caller's, newest first, with the embedded event; cancelled bookings remain listed; no token → 401.

`bookings.cancel.test.ts`:
- owner cancels before start → 200 `{ booking }` with `status: 'CANCELLED'`, seats restored by `tickets`, booking row retained.
- non-owner → 403 `FORBIDDEN`, status confirmed, seats unchanged.
- cancel twice → first 200, second 409 `BOOKING_ALREADY_CANCELLED`, seats restored exactly once.
- cancel after event start → 409 `EVENT_STARTED`, status confirmed, seats unchanged. Create a future event, book it, move its `dateTime` into the past with a direct Prisma update, then cancel.
- unknown booking → 404; no token → 401.

- [ ] **Step 2: Run and verify failures**

Run: `cd backend; npm test -- tests/integration/bookings.list.test.ts tests/integration/bookings.cancel.test.ts`
Expected: FAIL — routes missing.

- [ ] **Step 3: Implement**

- Repository `findByUser`: `where userId`, `orderBy bookedAt desc`, `include event`.
- Repository `cancelAtomically`: transaction:
  1. load booking incl. event; 404 if missing;
  2. if `booking.userId !== userId` throw 403;
  3. if `status === CANCELLED` throw 409 `BOOKING_ALREADY_CANCELLED`;
  4. if `event.dateTime <= now` throw 409 `EVENT_STARTED`;
  5. `updateMany({ where: { id, userId, status: 'CONFIRMED' }, data: { status: 'CANCELLED' } })`; if count 0 throw 409 `BOOKING_ALREADY_CANCELLED`;
  6. increment event seats by `booking.tickets`;
  7. return the updated booking with event.
- `bookingService.listMine`, `cancel`.
- Routes: `GET /bookings/me` with `requireAuth`; `POST /bookings/:id/cancel` with `requireAuth`.

- [ ] **Step 4: Run and verify green**

Run: `cd backend; npm test -- tests/integration/bookings.list.test.ts tests/integration/bookings.cancel.test.ts`
Expected: all passing.

- [ ] **Step 5: Commit**

```bash
git add backend
git commit -m "feat(bookings): add my-bookings history and safe cancellation" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 12: Concurrency proofs

**Files:**
- Create: `backend/tests/integration/bookings.concurrency.test.ts`

**Interfaces:**
- Consumes: existing booking/cancel HTTP endpoints.

- [ ] **Step 1: Write the failing concurrency tests**

- Create an event with 5 seats. Fire 20 parallel `POST /book` requests with `tickets: 1` from one user using `Promise.all`. Assert: exactly 5 responses with 201, exactly 15 with 409, final `seatsAvailable` 0, booking count 5, and no booking total is wrong.
- Create an event with 10 seats, book 2 as a user, then fire 10 parallel cancel requests for that booking. Assert: exactly 1 response with 200, 9 with 409, final seats 12, status CANCELLED.

- [ ] **Step 2: Run and verify failure if the implementation is not atomic**

Run: `cd backend; npm test -- tests/integration/bookings.concurrency.test.ts`
Expected: PASS if Task 10/11 are correct. If it fails, fix the transaction/conditional update before proceeding; do not weaken the test.

- [ ] **Step 3: Commit**

```bash
git add backend
git commit -m "test(bookings): prove no oversell or double seat restore under concurrency" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 13: Frontend foundation and visual design

**Files:**
- Create: `frontend/` Vite React TS app, `frontend/.env.example`, `frontend/src/index.css`, `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/lib/queryClient.ts`, `frontend/src/lib/format.ts`, `frontend/src/api/client.ts`, `frontend/src/api/types.ts`, `frontend/src/auth/AuthContext.tsx`, `frontend/src/layout/AppLayout.tsx`, `frontend/src/pages/NotFoundPage.tsx`, `frontend/src/test/setup.ts`, `frontend/src/test/server.ts`, `frontend/src/lib/format.test.ts`, `docs/DESIGN.md`
- Modify: `frontend/vite.config.ts`

**Interfaces:**
- Produces: `apiFetch<T>(path, options, token)`; `ApiError`; `formatMoney`; `AuthProvider`/`useAuth`; `queryClient`; `AppLayout`; Tailwind tokens.

- [ ] **Step 1: Invoke the frontend-design skill**

Use `skill` with `frontend-design`. Produce `docs/DESIGN.md` with: 4–6 named hex values, display/body typefaces, layout concept (with a text wireframe), alignment, motion rules, and the design principles. Avoid the generated-default tells listed in the skill. Then review the plan against the brief; revise any default-looking choice before coding.

- [ ] **Step 2: Scaffold the project**

Run: `npm create vite@latest frontend -- --template react-ts` (in the repo root), then install `tailwindcss @tailwindcss/vite react-router-dom @tanstack/react-query react-hook-form @hookform/resolvers zod` and dev deps `vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom msw @playwright/test`. Add the Tailwind Vite plugin and Vitest config (jsdom, setup file, globals). Add `frontend/.env.example` with `VITE_API_BASE_URL=http://localhost:3000/api`.

- [ ] **Step 3: Write the failing formatter/api-client tests**

`format.test.ts`: `formatMoney(2550)` -> `$25.50`; `formatDateTime` renders a stable UTC/local label for a fixed ISO string.
`api/client` tests (in `src/api/client.test.ts`): successful JSON returns data; an error response throws `ApiError` with status/code/message; a network failure throws a generic `ApiError`.

- [ ] **Step 4: Run and verify failure**

Run: `cd frontend; npm test -- src/lib/format.test.ts src/api/client.test.ts`
Expected: FAIL — modules missing.

- [ ] **Step 5: Implement the foundation**

- `index.css`: `@import "tailwindcss";` plus the `@theme` tokens from `docs/DESIGN.md` (colors, fonts, radii).
- `lib/format.ts`: `formatMoney` using `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })`; `formatDateTime` using `Intl.DateTimeFormat` with a stable locale/timezone; `isStarted(dateTime)` compares to `Date.now()`.
- `api/client.ts`: `API_BASE` from `VITE_API_BASE_URL`; `apiFetch` sets JSON headers and Bearer token, parses JSON, throws `ApiError`.
- `api/types.ts`: `User`, `Event`, `Booking`, `AuthResponse`, `ApiErrorBody`.
- `auth/AuthContext.tsx`: token in `localStorage` (`incubyte.token`), user in state; login/register call the API; logout clears; on mount, if a token exists, call `GET /api/auth/me` and hydrate or clear on failure.
- `lib/queryClient.ts`: a `QueryClient` with sensible defaults (retry 1, staleTime 30s).
- `App.tsx`: providers (QueryClient, Auth, BrowserRouter) and routes (placeholders for pages, `NotFoundPage`).
- `layout/AppLayout.tsx`: header with brand, Events/My Bookings links, Admin link only for admins, logout; responsive nav; `<Outlet />`.
- `test/setup.ts`: `@testing-library/jest-dom/vitest`; MSW server lifecycle (`beforeAll`, `afterEach`, `afterAll`).
- `test/server.ts`: MSW server with default handlers for `/api/auth/me` (401) and empty events.

- [ ] **Step 6: Run and verify green**

Run: `cd frontend; npm test -- src/lib/format.test.ts src/api/client.test.ts`
Expected: passing.

- [ ] **Step 7: Commit**

```bash
git add docs/DESIGN.md frontend
git commit -m "feat(frontend): scaffold vite app with tailwind, routing, auth context, and api client" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 14: Login, registration, and route guards

**Files:**
- Create: `frontend/src/pages/LoginPage.tsx`, `frontend/src/pages/RegisterPage.tsx`, `frontend/src/auth/ProtectedRoute.tsx`, `frontend/src/auth/AdminRoute.tsx`, `frontend/src/components/Button.tsx`, `frontend/src/components/Field.tsx`, `frontend/src/pages/LoginPage.test.tsx`, `frontend/src/pages/RegisterPage.test.tsx`, `frontend/src/auth/ProtectedRoute.test.tsx`
- Modify: `frontend/src/App.tsx`, `frontend/src/test/server.ts`

**Interfaces:**
- Produces: `LoginPage`, `RegisterPage`, `ProtectedRoute`, `AdminRoute`, `Button`, `Field`.

- [ ] **Step 1: Write the failing tests**

- `RegisterPage.test.tsx`: submitting empty shows name/email/password errors; a valid submit POSTs once, stores the token, and navigates to `/`.
- `LoginPage.test.tsx`: invalid credentials show the server message in an alert; valid login stores the token and navigates.
- `ProtectedRoute.test.tsx`: unauthenticated visits `/bookings` redirect to `/login`; authenticated users see the page; `AdminRoute` redirects a USER to `/`.

- [ ] **Step 2: Run and verify failures**

Run: `cd frontend; npm test -- src/pages/LoginPage.test.tsx src/pages/RegisterPage.test.tsx src/auth/ProtectedRoute.test.tsx`
Expected: FAIL — components missing.

- [ ] **Step 3: Implement**

- `Button`/`Field`: accessible primitives with variants, labels, error text, `aria-invalid`, `aria-describedby`.
- `LoginPage`/`RegisterPage`: React Hook Form + Zod; server error alert; links between pages; disable submit while pending.
- `ProtectedRoute`: if no token/user, `<Navigate to="/login" replace state={{ from }} />`; otherwise `<Outlet />`.
- `AdminRoute`: if `user.role !== 'ADMIN'`, `<Navigate to="/" replace />`.
- `App.tsx`: wire public auth routes and protected routes inside `AppLayout`.

- [ ] **Step 4: Run and verify green**

Run: `cd frontend; npm test -- src/pages/LoginPage.test.tsx src/pages/RegisterPage.test.tsx src/auth/ProtectedRoute.test.tsx`
Expected: passing.

- [ ] **Step 5: Commit**

```bash
git add frontend
git commit -m "feat(frontend): add auth pages and protected routes" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 15: Events dashboard, search, and filter UI

**Files:**
- Create: `frontend/src/api/events.ts`, `frontend/src/features/events/EventsPage.tsx`, `frontend/src/features/events/EventCard.tsx`, `frontend/src/features/events/SearchFilters.tsx`, `frontend/src/features/events/useEvents.ts`, `frontend/src/features/events/EventsPage.test.tsx`, `frontend/src/features/events/EventCard.test.tsx`, `frontend/src/components/EmptyState.tsx`, `frontend/src/components/ErrorState.tsx`, `frontend/src/components/Skeleton.tsx`, `frontend/src/components/Badge.tsx`
- Modify: `frontend/src/App.tsx`, `frontend/src/test/server.ts`

**Interfaces:**
- Produces: `GET /events`/`/events/search` client; `EventsPage`, `EventCard`, `SearchFilters`, `useEvents(filters)`.

- [ ] **Step 1: Write the failing tests**

- `EventsPage.test.tsx`: shows skeleton while loading; renders event cards; shows empty state when the list is empty; shows an error state with retry on API failure; applying a name/category/date/price filter calls the API with the expected query string.
- `EventCard.test.tsx`: shows name/venue/category/price/date/seats; Book disabled with "Sold out" when `seatsAvailable === 0`; Book disabled with "Started" when `dateTime` is in the past; Book enabled otherwise.

- [ ] **Step 2: Run and verify failures**

Run: `cd frontend; npm test -- src/features/events/EventsPage.test.tsx src/features/events/EventCard.test.tsx`
Expected: FAIL — components missing.

- [ ] **Step 3: Implement**

- `api/events.ts`: `listEvents(params)` builds `URLSearchParams` and calls `/events` or `/events/search`.
- `useEvents`: TanStack Query with key `['events', filters]`, `placeholderData: keepPreviousData`.
- `EventsPage`: filter state, debounced text (300ms), grid, loading/empty/error states, toast on Book success (wired in Task 16).
- `EventCard`: ticket-stub styling from the design tokens; accessible button states; passes the event to the book dialog.
- `SearchFilters`: name, venue, category (datalist with the four suggestions), dateFrom/dateTo, minPrice/maxPrice, Reset.
- `EmptyState`/`ErrorState`/`Skeleton`/`Badge`: reusable, accessible.

- [ ] **Step 4: Run and verify green**

Run: `cd frontend; npm test -- src/features/events/EventsPage.test.tsx src/features/events/EventCard.test.tsx`
Expected: passing.

- [ ] **Step 5: Commit**

```bash
git add frontend
git commit -m "feat(frontend): add event dashboard, search, and filters" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 16: Booking dialog

**Files:**
- Create: `frontend/src/features/events/BookDialog.tsx`, `frontend/src/features/events/useBookTickets.ts`, `frontend/src/components/Dialog.tsx`, `frontend/src/features/events/BookDialog.test.tsx`
- Modify: `frontend/src/features/events/EventsPage.tsx`, `frontend/src/features/events/EventCard.tsx`, `frontend/src/test/server.ts`, `frontend/src/App.tsx` (toast provider)

**Interfaces:**
- Produces: `BookDialog`, `useBookTickets`, `Dialog`, toast context.

- [ ] **Step 1: Write the failing tests**

`BookDialog.test.tsx`: opens with quantity 1 and the computed total; increasing quantity updates the total; submitting calls `POST /events/:id/book` once and closes with a success toast; a 409 `INSUFFICIENT_SEATS` shows the server message and keeps the dialog open; quantity 0/negative is blocked by validation; the dialog traps focus and closes on Escape.

- [ ] **Step 2: Run and verify failure**

Run: `cd frontend; npm test -- src/features/events/BookDialog.test.tsx`
Expected: FAIL — components missing.

- [ ] **Step 3: Implement**

- `Dialog`: native `<dialog>` with `showModal()`, accessible title, close on Escape/backdrop, focus return.
- `BookDialog`: RHF + Zod quantity, max = seats available, total = price × quantity, error alert, submit pending state.
- `useBookTickets`: mutation calls `bookTickets(eventId, tickets)`, invalidates `['events']`, `['event', id]`, `['bookings']`, pushes a success toast.
- Toast context: small provider with `addToast({ type, message })` and an accessible live region.
- Wire the Book button/dialog into `EventCard`/`EventsPage`.

- [ ] **Step 4: Run and verify green**

Run: `cd frontend; npm test -- src/features/events/BookDialog.test.tsx`
Expected: passing.

- [ ] **Step 5: Commit**

```bash
git add frontend
git commit -m "feat(frontend): add booking dialog with validation and error states" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 17: My Bookings and cancellation

**Files:**
- Create: `frontend/src/api/bookings.ts`, `frontend/src/features/bookings/MyBookingsPage.tsx`, `frontend/src/features/bookings/useBookings.ts`, `frontend/src/features/bookings/useCancelBooking.ts`, `frontend/src/features/bookings/CancelBookingDialog.tsx`, `frontend/src/features/bookings/MyBookingsPage.test.tsx`
- Modify: `frontend/src/App.tsx`, `frontend/src/test/server.ts`

**Interfaces:**
- Produces: `GET /bookings/me`, `POST /bookings/:id/cancel` client; `MyBookingsPage`, `CancelBookingDialog`.

- [ ] **Step 1: Write the failing tests**

`MyBookingsPage.test.tsx`: renders bookings with event name, tickets, total, booked date, status badge; cancelled bookings show "Cancelled" and no Cancel button; eligible confirmed future bookings show Cancel; clicking Cancel opens confirmation; confirming calls the endpoint once and updates the status; a 409 shows the server message; loading/empty/error states.

- [ ] **Step 2: Run and verify failure**

Run: `cd frontend; npm test -- src/features/bookings/MyBookingsPage.test.tsx`
Expected: FAIL — components missing.

- [ ] **Step 3: Implement**

- `api/bookings.ts`: `listMyBookings()`, `cancelBooking(id)`.
- `useBookings`: query key `['bookings']`.
- `useCancelBooking`: mutation invalidates `['bookings']`, `['events']`, `['event', id]`, success toast.
- `MyBookingsPage`: list/cards, status badges, eligibility check (`CONFIRMED` and event date > now), empty state with a link to events.
- `CancelBookingDialog`: confirmation copy, pending state, error alert.

- [ ] **Step 4: Run and verify green**

Run: `cd frontend; npm test -- src/features/bookings/MyBookingsPage.test.tsx`
Expected: passing.

- [ ] **Step 5: Commit**

```bash
git add frontend
git commit -m "feat(frontend): add my-bookings page and cancellation flow" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 18: Admin event management UI

**Files:**
- Create: `frontend/src/features/admin/AdminEventsPage.tsx`, `frontend/src/features/admin/EventForm.tsx`, `frontend/src/features/admin/AddSeatsDialog.tsx`, `frontend/src/features/admin/useAdminEvents.ts`, `frontend/src/features/admin/AdminEventsPage.test.tsx`
- Modify: `frontend/src/App.tsx`, `frontend/src/test/server.ts`

**Interfaces:**
- Produces: admin list (including past), create/edit/delete, add seats; admin route at `/admin/events`, `/admin/events/new`, `/admin/events/:id/edit`.

- [ ] **Step 1: Write the failing tests**

`AdminEventsPage.test.tsx`: non-admin redirected; admin sees upcoming and past events; create form validates required fields and calls `POST /events` once; edit form preloads and calls `PUT /events/:id`; delete confirmation calls `DELETE` and removes the row; delete with bookings shows the 409 message; add-seats validates integer >= 1 and calls the endpoint; all mutations invalidate the list.

- [ ] **Step 2: Run and verify failure**

Run: `cd frontend; npm test -- src/features/admin/AdminEventsPage.test.tsx`
Expected: FAIL — components missing.

- [ ] **Step 3: Implement**

- `api/events.ts`: `getEvent(id)`, `createEvent`, `updateEvent`, `deleteEvent`, `addSeats`; admin list uses `?includePast=true`.
- `useAdminEvents`: queries/mutations with invalidation.
- `AdminEventsPage`: table/list with actions, empty state, create button.
- `EventForm`: RHF + Zod (code, name, venue, category with suggestions, date/time, price, seats), create/edit modes, server error alert.
- `AddSeatsDialog`: integer input, confirmation, error alert.
- `App.tsx`: nested `AdminRoute` routes.

- [ ] **Step 4: Run and verify green**

Run: `cd frontend; npm test -- src/features/admin/AdminEventsPage.test.tsx`
Expected: passing.

- [ ] **Step 5: Commit**

```bash
git add frontend
git commit -m "feat(frontend): add admin event management and seat controls" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 19: UI polish, accessibility, and responsive review

**Files:**
- Modify: all frontend pages/components as needed; `docs/DESIGN.md`
- Create: `frontend/src/test/a11y.test.tsx` (or per-page axe checks)

**Interfaces:**
- Consumes: all pages/components.

- [ ] **Step 1: Invoke the `impeccable` skill**

Ask it to critique the implemented UI against the brief: hierarchy, typography, color, spacing, motion, copy, accessibility, responsive behavior, empty/error/loading states. Apply the highest-value fixes only; do not add decorative noise.

- [ ] **Step 2: Add accessibility tests**

Install `vitest-axe` (or use `axe-core` with a small helper). Add axe checks for `LoginPage`, `EventsPage`, `MyBookingsPage`, and `AdminEventsPage`; assert no violations. Add keyboard tests: tab to the Book/Cancel buttons, Escape closes dialogs, focus returns to the trigger.

- [ ] **Step 3: Responsive and state audit**

Check at 360px, 768px, and 1280px widths. Ensure no horizontal scroll, readable line lengths, visible focus rings, disabled states with reasons, and `prefers-reduced-motion` respected. Fix issues.

- [ ] **Step 4: Run all frontend tests and the production build**

Run: `cd frontend; npm test; npm run typecheck; npm run lint; npm run build`
Expected: all clean.

- [ ] **Step 5: Commit**

```bash
git add frontend docs/DESIGN.md
git commit -m "style(frontend): polish accessibility, responsive layout, and states" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 20: End-to-end tests

**Files:**
- Create: `backend/scripts/e2e-server.ts`, `frontend/playwright.config.ts`, `frontend/e2e/user-journey.spec.ts`, `frontend/e2e/admin-journey.spec.ts`
- Modify: `frontend/package.json` (`e2e` script), `backend/package.json` (`e2e:server` script)

**Interfaces:**
- Produces: a deterministic E2E stack backed by `TEST_DATABASE_URL`; admin `admin@e2e.test` / `AdminPass123!`; seeded events.

- [ ] **Step 1: Write the deterministic E2E server script**

`backend/scripts/e2e-server.ts` must, in order: load dotenv; require `TEST_DATABASE_URL`; set `DATABASE_URL`/`DIRECT_URL` to it; set `PORT=3001` and a fixed `JWT_SECRET`; run `prisma migrate deploy`; truncate bookings/events/users; seed the admin via `seedAdmin`; seed 3 future events (one sold out, one normal, one past); then import and start `src/server.ts`. Use dynamic imports after setting env so Prisma reads the test URL.

- [ ] **Step 2: Write the failing E2E specs**

`user-journey.spec.ts`: open `/`, register a unique user, see upcoming events, search for the seeded event, book 2 tickets, see the success toast, open My Bookings, cancel the booking, see Cancelled and seats restored.
`admin-journey.spec.ts`: log in as the seeded admin, open Admin Events, create an event, add 10 seats, edit the name, delete an event with no bookings; attempt to delete an event with a booking and see the 409 message.

- [ ] **Step 3: Configure Playwright**

`playwright.config.ts`: `testDir: ./e2e`, `baseURL: http://localhost:5173`, Chromium only, trace on first retry, `webServer` array:
- backend: `npm --prefix ../backend run e2e:server`, url `http://localhost:3001/health`, timeout 120s.
- frontend: `npm run dev -- --port 5173`, url `http://localhost:5173`, env `VITE_API_BASE_URL=http://localhost:3001/api`.

- [ ] **Step 4: Run and verify**

Run: `cd frontend; npx playwright install chromium; npm run e2e`
Expected: both specs pass. If a spec fails, fix the app, not the assertion.

- [ ] **Step 5: Commit**

```bash
git add backend frontend
git commit -m "test(e2e): cover user booking/cancel and admin event management journeys" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 21: CI workflow

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: backend/frontend test and build scripts.

- [ ] **Step 1: Write the workflow**

`.github/workflows/ci.yml`:
- Trigger on push/PR to `main`.
- `backend` job: Ubuntu, Node 24 with npm cache, Postgres 16 service on 5432 with health checks, env `DATABASE_URL`/`DIRECT_URL`/`TEST_DATABASE_URL` pointing at the service, dummy `JWT_SECRET`, `BCRYPT_ROUNDS=4`; run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:coverage`; upload `backend/coverage`.
- `frontend` job: Ubuntu, Node 24, `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
- `e2e` job: needs both; Node 24, Postgres service, install backend/frontend deps, `npx playwright install --with-deps chromium`, `npm --prefix frontend run e2e`; upload `frontend/playwright-report` on failure.

- [ ] **Step 2: Validate locally**

Run the same commands locally: `cd backend; npm run lint; npm run typecheck; npm run test:coverage`; `cd frontend; npm run lint; npm run typecheck; npm test; npm run build`. All must pass. YAML syntax can be checked with `npx --yes yaml-lint .github/workflows/ci.yml` or by inspection.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: add github actions for backend, frontend, and e2e" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 22: Documentation, screenshots, test report, and raw AI history

**Files:**
- Create: `TEST_REPORT.md`, `docs/screenshots/*.png`, `prompts/*.json`, `frontend/e2e/screenshots.spec.ts`
- Modify: `README.md`, `docs/DESIGN.md`

**Interfaces:**
- Consumes: the full app and test suite.

- [ ] **Step 1: Capture screenshots**

Add `frontend/e2e/screenshots.spec.ts` that logs in and captures: login, registration, events dashboard (desktop 1280×800 and mobile 390×844), book dialog, my bookings with a cancelled booking, admin event list, event form, and add-seats dialog. Save to `docs/screenshots/` with descriptive names. Run it with the E2E stack.

- [ ] **Step 2: Produce the test report**

Run `cd backend; docker compose up -d; npm run test:coverage` and `cd frontend; npm test`. Record in `TEST_REPORT.md`: date, environment, commands, pass/fail counts, coverage summary, E2E results, and a short note on what is not covered (e.g., real payment, email, deployment). Do not invent numbers.

- [ ] **Step 3: Export raw AI history**

Run `opencode session export "$env:OPENCODE_SESSION_ID" > prompts/opencode-session-<session-id>.json`. Export every session used for the assessment. Target only the Neon password and any other credential in the exported files: replace the password string with `[REDACTED]` using a PowerShell `-replace`; do not rewrite or summarize anything else. Verify with `Select-String -Pattern "npg_" prompts` that no password remains. Add a one-line note in `README.md` that credentials/local paths were redacted as permitted by the assessment.

- [ ] **Step 4: Write the README**

Include: project overview, features, architecture (text diagram), tech stack, prerequisites, backend setup (`.env` keys, `npm install`, `prisma migrate deploy`/`dev`, `seed:admin`, `npm run dev`), frontend setup (`npm install`, `.env`, `npm run dev`), test commands (docker compose, backend, frontend, E2E), API summary table, screenshots embedded from `docs/screenshots/`, limitations, and the mandatory **My AI Usage** section (tools: OpenCode with DeepSeek V4.1 Flash, Superpowers skills, frontend-design; how they were used; reflection).

- [ ] **Step 5: Verify the docs against reality**

Start both servers, register/login, create an event as admin, book, cancel, and run the test commands exactly as README states. Fix any mismatch.

- [ ] **Step 6: Commit**

```bash
git add README.md TEST_REPORT.md docs/screenshots prompts
git commit -m "docs: add setup guide, screenshots, test report, and raw ai history" -m "Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>"
```

---

## Task 23 (deferred): Deployment

Do not start until the core deliverables are complete and the user asks. When it happens: deploy the backend to a Node host with `DATABASE_URL`/`DIRECT_URL`/`JWT_SECRET`/`CORS_ORIGIN`, deploy the frontend to a static host with `VITE_API_BASE_URL`, run `prisma migrate deploy`, seed the admin, verify the live user and admin journeys, and add the link to the README.

---

## Spec Coverage Map

| Assessment requirement | Task |
|---|---|
| Backend stack, real database | 1, 2 |
| Register / login / JWT | 3, 4 |
| Admin seed and role | 5 |
| Event create, unique code | 6 |
| Upcoming list, search filters, detail | 7 |
| Event update/delete, admin only | 8 |
| Add seats | 9 |
| Book tickets, integer/availability/past rules | 10 |
| Booking record (user, event, tickets, total, time, status) | 10 |
| My bookings | 11 |
| Cancel owner-only, before start, once, seat restore, history | 11 |
| Concurrency safety | 12 |
| React + HTML5 + CSS3 + Tailwind | 13–18 |
| Register/login forms | 14 |
| Dashboard, search/filter | 15 |
| Book button, disabled sold-out/started | 15, 16 |
| My Bookings + cancel | 17 |
| Admin CRUD + add seats UI | 18 |
| Responsive, appealing, accessible, states | 19 |
| E2E journeys | 20 |
| TDD, clean code, Git | Every task |
| CI tests | 21 |
| README, setup, screenshots, test report, prompts, AI usage | 22 |
| Deployment (optional, deferred) | 23 |

## Self-Review Notes

- Type names are consistent across tasks: `EventRecord.ticketPriceCents`, `BookingRecord.totalPriceCents`, `toEventView`, `toBookingView`, `EventService.create/list/search/getById/update/delete/addSeats`, `BookingService.book/listMine/cancel`.
- Every endpoint in the design has a task. Every business rule has a test in the owning task.
- Test assertions use fixed literals/HTTP statuses, not recomputed implementation values.
- The plan avoids full implementation bodies; signatures, file paths, and assertions are the decisions the implementer cannot infer.
- Review Focus items are pinned: oversell (10, 12), non-owner cancel (11), invalid tickets (10), started events (10, 15, 16), duplicate codes (6, 8).
