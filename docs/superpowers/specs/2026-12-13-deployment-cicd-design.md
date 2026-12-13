# Deployment & CD Design — Event Ticket Booking System

Date: 13 December 2026
Status: Draft for approval
Supersedes: nothing (new work)

## Intent and why

The application is complete and tested locally and in GitHub Actions, but it can only be demonstrated by running two processes and a database. The assessment offers brownie points for a live deployment, and a public URL also makes the work easier for a reviewer to evaluate than a clone-and-run setup.

The goal is a **public, free-tier deployment plus a CD pipeline that only ships green builds**. The deployed artifact must behave exactly like the tested stack: the same Express API, the same React SPA, the same PostgreSQL schema on Neon, and the same auth/booking rules.

## Goals

- Deploy the React SPA to Vercel and the Express API to Render, using the existing Neon PostgreSQL database.
- Keep the full CI suite (backend, frontend, E2E) as the gate; deploy automatically on `main` only after all three jobs pass.
- Make the deployment reproducible from the repository (`render.yaml`, `vercel.json`, workflow files, `docs/DEPLOYMENT.md`).
- Keep credentials out of the repository and out of build logs; use platform-generated or operator-supplied secrets.
- Verify the live app end-to-end (health, CORS, login, booking, cancellation, admin seat management) before calling it done.

## Non-goals

- No custom domain, paid plan, multi-region setup, or preview/staging environment.
- No change to application behaviour, schema, API contract, or UI.
- No container image, Kubernetes, or Terraform.
- No secrets manager beyond GitHub/Vercel/Render environment settings.
- No migration away from Neon.

## Anti-goals (would make this a failure)

- Shipping on a red build.
- Writing the Neon password, JWT secret, or admin password into the repo, docs, logs, workflow output, or screenshots.
- Breaking the existing local/E2E workflow or the green CI checks.
- A deployment that renders but cannot log in, book, or reach the API because CORS or the build-time API URL is wrong.

## Constraints

- **Free tiers only.** Render free web services spin down after 15 minutes idle; the first request afterwards can take 30–60 seconds. Vercel serves the SPA from its CDN and is effectively always warm.
- **Vite bakes `VITE_API_BASE_URL` at build time.** The Vercel build must run with the public Render URL; changing it requires a rebuild.
- **One allowed CORS origin.** `CORS_ORIGIN` is a single string, so it must be the exact Vercel production origin.
- **Neon needs two URLs.** Runtime uses the pooled host (`DATABASE_URL` with `pgbouncer=true`); Prisma Migrate uses the direct host (`DIRECT_URL`).
- **The existing Neon database is reused.** No data reset; the admin user is updated in place by the idempotent seed (it upserts and rewrites the password hash). The Neon project is dedicated to this assessment (confirmed by the operator on 13 December 2026), so rotating its password is safe.
- **Local Neon connectivity is not a deployment dependency.** The host is intermittently unreachable from the current machine. Password rotation happens in the Neon console and the seed runs on Render's network. If Render also cannot reach the pooled host, switch runtime `DATABASE_URL` to the direct host (which has worked from this machine) and keep `DIRECT_URL` for migrations.
- **The repository is public.** GitHub Actions minutes are free, so the keep-alive schedule is affordable. The `prompts/` exports have already been regenerated with credentials redacted; the pre-push scan is repeated before this work is merged.
- **The operator must rotate exposed credentials first.** The current Neon password, admin password, and JWT secret appeared in chat/session history. They must not be used for the public deployment.
- **The agent cannot create accounts or read tokens.** Vercel/Render account creation, token creation, and secret entry are operator steps.

## Approaches considered

### A. Vercel (frontend) + Render (backend) + Neon — chosen

Vercel is a CDN-first static host with a native Vite preset and SPA routing. Render runs the existing long-lived Express process unchanged, with a blueprint file for reproducible service settings. Neon stays as the database.

Trade-offs: two dashboards and one cold-start caveat (Render free). In exchange, no application code changes, free tiers, and a straightforward gated CD flow.

### B. Render for both

One platform and one deploy hook, but the static-site SPA rewrite is manual and the frontend loses Vercel's CDN/preview ergonomics. Same cold start. Rejected because it is strictly less convenient for no functional gain.

### C. Vercel serverless backend

Fastest warm path, but Express must be adapted to a serverless handler, Prisma engines must be bundled for the function, and connection pooling behaviour changes. More risk to a working app than the deployment is worth. Rejected.

## Design

### Architecture

```text
Reviewer browser
  ├── https://<vercel-project>.vercel.app        React SPA (Vercel CDN)
  └── fetch https://<render-service>.onrender.com/api
            └── Express + Prisma ── pooled ──► Neon PostgreSQL
                                      direct ──► prisma migrate deploy

GitHub
  push/PR ──► CI: Backend + Frontend + E2E
  main only, after E2E green:
      ├── POST Render deploy hook  (backend build + migrate + start)
      └── vercel pull/build/deploy (frontend production)
```

### Repository changes

1. **`render.yaml`** (new, repository root): Render Blueprint for one free Node web service.
   - `name: incubyte-events-api`, `runtime: node`, `rootDir: backend`, `region: singapore` (closest to the Neon `ap-southeast-1` database), `plan: free`, `autoDeployTrigger: off` (the current field; `autoDeploy: false` is deprecated).
   - `buildCommand: npm ci --include=dev && npx prisma generate && npm run build` (`--include=dev` is required because the service sets `NODE_ENV=production`, which makes npm omit devDependencies; TypeScript needs `@types/node` and the runtime needs the Prisma CLI and `tsx`).
   - `startCommand: npx prisma migrate deploy && node dist/server.js`
   - `initialDeployHook: npm run seed:admin` (runs once after the first successful deploy, with the service's env vars, so the admin exists without exposing database credentials locally).
   - `healthCheckPath: /health`
   - Env: `NODE_ENV=production`, `NODE_VERSION=24`, `BCRYPT_ROUNDS=12`, `ADMIN_NAME=Admin`; `DATABASE_URL`, `DIRECT_URL`, `CORS_ORIGIN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` with `sync: false`; `JWT_SECRET` with `generateValue: true` (Render generates a base64 256-bit value).
   - `npm ci --include=dev` keeps the `prisma` CLI and `tsx` installed for the start command and the seed, so migrations run on boot and the seed script remains runnable. `prisma migrate deploy` runs on every boot; the seed does not.

2. **`frontend/vercel.json`** (new): SPA fallback using the documented Vite/SPA rewrite: `rewrites: [{ "source": "/(.*)", "destination": "/index.html" }]`. Static assets continue to be served before the rewrite.

3. **`.github/workflows/ci.yml`** (edit): keep the three existing test jobs; add:
   - `deploy-backend`: `needs: [e2e]`, `if: github.event_name == 'push' && github.ref == 'refs/heads/main'`, `environment: production`, POST `${RENDER_DEPLOY_HOOK_URL}&ref=${GITHUB_SHA}`. The `ref` pins the deploy to the exact commit the tests validated; the hook URL is never echoed.
   - `deploy-frontend`: `needs: [e2e, deploy-backend]`, same condition, `npm ci` in `frontend`, then `vercel pull --yes --environment=production`, `vercel build --prod`, `vercel deploy --prebuilt --prod` with `secrets.VERCEL_TOKEN`, `secrets.VERCEL_ORG_ID`, `secrets.VERCEL_PROJECT_ID`.
   - Job-level `concurrency` on both deploy jobs: `{ group: deploy-production, cancel-in-progress: false }`, so deploys cannot interleave while the test jobs stay unconstrained. A newer pending deploy supersedes an older pending one; an in-progress deploy finishes.
   - The Vercel CLI is pinned to the major version used during setup.

4. **`.github/workflows/keep-alive.yml`** (new, optional but recommended): every 10 minutes, `curl -fsS "${{ vars.BACKEND_URL }}/health"` if `vars.BACKEND_URL` is set. Keeps the Render free instance warm (≈730 of the 750 free monthly hours). Public-repo Actions minutes are free. Can be deleted if cold starts are acceptable.

5. **`docs/DEPLOYMENT.md`** (new): prerequisites, credential rotation, exact Render/Vercel setup order, env matrix, GitHub secrets/variables, seed command, verification checklist, rollback, cold-start/troubleshooting notes.

6. **`README.md`** (edit): add `## Live demo` with the public URLs and `## Deployment` linking to the guide; keep local setup unchanged.

7. **`TEST_REPORT.md`** (edit after deployment): add live verification results (health, CORS, login, booking/cancel, admin) and the CD gate description.

No application source, schema, or test changes are planned.

### CI/CD flow

| Trigger | Behaviour |
|---|---|
| Pull request to `main` | Backend, Frontend, E2E run. Deploy jobs are skipped. |
| Push to `main` | The same three jobs run; only if all pass do the two deploy jobs run, in order backend → frontend. |
| Manual | Optional keep-alive can also be run via `workflow_dispatch`. |

The Environment is `production`, so GitHub records each deployment and its commit. Job-level `cancel-in-progress: false` ensures a deploy that has started is not aborted by a newer push.

### Environment and secret matrix

| Name | Where | Source | Notes |
|---|---|---|---|
| `DATABASE_URL` | Render (secret) | Neon pooled URL | New password after rotation; `sslmode=require&pgbouncer=true` |
| `DIRECT_URL` | Render (secret) | Neon direct URL | Used only by `prisma migrate deploy` |
| `JWT_SECRET` | Render (generated) | Render `generateValue` | ≥32 chars; never stored in repo |
| `CORS_ORIGIN` | Render (secret) | Vercel production origin | Exact scheme + host, no trailing slash |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | Render (secret/value) | Operator | Strong password; used once by the seed |
| `NODE_ENV`, `NODE_VERSION`, `BCRYPT_ROUNDS` | Render (value) | Blueprint | `production`, `24`, `12` |
| `VITE_API_BASE_URL` | Vercel (production env) | `https://<render-service>.onrender.com/api` | Baked at build time |
| `VERCEL_TOKEN` | GitHub secret | Vercel account token | Used by the CLI |
| `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` | GitHub secrets | Vercel project → Settings → General (Team ID / Project ID) | Not committed |
| `RENDER_DEPLOY_HOOK_URL` | GitHub secret | Render service → Deploy Hook | Full URL; treat as a credential |
| `BACKEND_URL` | GitHub repository variable | Public Render URL | Used by keep-alive; optional |

### Bootstrap order

The order matters because the frontend needs the API URL and the API needs the frontend origin:

1. **Rotate credentials**: Neon password in the Neon console; generate a new admin password and keep it out of git. Update local `backend/.env` (gitignored) if local use is still wanted; it is not needed for Render.
2. **Create the Render Blueprint** from the repository once `render.yaml` is on the default branch (or via the branch selector). Set the `sync: false` values from step 1; confirm `JWT_SECRET` was generated. Wait for the first deploy and check `GET /health`. The `initialDeployHook` runs the admin seed once with the service env values.
3. **Create the Vercel project** by importing the repository with Root Directory `frontend` (framework Vite) and production `VITE_API_BASE_URL = <render-url>/api`; deploy once so the production domain exists. Then disconnect the project's Git integration (Settings → Git → Disconnect) so the gated workflow, not Vercel auto-deploy, owns production. Copy the Project ID and Team ID for `VERCEL_PROJECT_ID`/`VERCEL_ORG_ID`.
4. **Set `CORS_ORIGIN`** on Render to the Vercel production origin; redeploy/restart backend.
5. **Add GitHub secrets/variables** from the matrix. The deploy jobs are already in the workflow; they stay skipped on PRs.
6. **Verify the seeded admin** on the live API/browser. The primary seed path is Render's `initialDeployHook` using the Render environment values (same admin email as before, so the upsert replaces the exposed password hash). Fallback if the hook did not run: `npm run seed:admin` from a machine that can reach Neon (the local host is intermittent) or a temporary one-off Render job; do not add database credentials to GitHub for this.
7. **Merge/push to `main`**. CI must be green; then backend and frontend deploy jobs run. Watch the Actions run and the Render/Vercel dashboards.
8. **Verify live** (below) and fill the URLs into the README/test report.

Implementation will happen on a `feat/deployment` branch and a PR, so the deploy jobs can be reviewed while they are still skipped; they are enabled for real only when merged to `main` after the secrets exist.

### Rollback

- **Frontend:** Vercel keeps immutable deployments; promote the previous one (dashboard → Deployments → Promote) or re-run the workflow at the previous commit.
- **Backend:** Render keeps deploy history; roll back to the previous deploy. If the new release ran a destructive migration, rollback is not automatic — this change adds no migrations, and future migrations should remain backward compatible for one release.
- **Pipeline:** disabling the two deploy jobs or the keep-alive workflow stops CD without touching the app.

### Verification

Before deployment:
- `npm run build` in `frontend` with `VITE_API_BASE_URL=https://example.invalid/api` to prove the public URL is baked in (grep the bundle).
- Parse `render.yaml`, `vercel.json`, and the workflows as JSON/YAML locally.
- Run the existing suites (81 backend, 51 frontend, 5 E2E) and confirm CI on the PR is green with deploy jobs skipped.
- Validate the `vercel.json` rewrite does not shadow `/assets/*`.
- Re-run the secret scan over tracked files and `prompts/` before pushing.

After deployment:
- `GET https://<backend>/health` returns `{ "status": "ok" }`.
- Preflight/GET with `Origin: https://<frontend>` returns the matching `access-control-allow-origin`; a different origin does not.
- Agent-run: register a fresh user through the live UI, load the dashboard, book one seat on a future demo event, cancel it, and confirm the seat is restored and a refresh keeps the session. Run the same journey as a temporary Playwright probe against the live URLs (not committed).
- Operator-run (unless admin credentials are supplied locally, never in chat): log in as admin, confirm the event catalogue and seat counts, create a disposable event, add seats, then delete it before it has bookings. The admin journey cannot be honestly automated without credentials.
- Confirm the GitHub Actions run shows all test jobs green and both deploy jobs green, and that the deploy jobs are skipped on the PR.

### Live data handling

The existing Neon catalogue is reused. After deployment the operator checks that at least two future events with seats are visible; if the catalogue is empty or all events are in the past, create two or three future events through the existing admin UI (no new seed script or repository change). Booking/cancellation verification uses a future demo event and restores the seat count; add-seats verification uses a disposable event with no bookings so it can be deleted cleanly. No development users or bookings are deleted, because none are exposed by the API to other users.

### Risks and mitigations

| Risk | Mitigation |
|---|---|
| Render free cold start (30–60s) | Keep-alive every 10 min; document the first-request delay. |
| Neon pooled host unreachable from some networks | Render's network is independent of the local issue; if the pooler fails, switch runtime `DATABASE_URL` to the direct URL temporarily (documented). |
| CORS misconfiguration | Set the exact Vercel origin after the domain exists; verify with curl; the backend fails closed. |
| `VITE_API_BASE_URL` missing at build | Set it in Vercel production env before the first deploy; grep the built bundle during verification. |
| Secrets leaked in workflow logs | Never echo secrets; `curl -fsS` without `-v`; GitHub masks secret values. |
| Free-tier limits | Single service, one region, no always-on paid resources; keep-alive stays within 750 h. |
| Vercel/Render account or token unavailable | Operator provides accounts and adds secrets; implementation stops at that boundary. |
| Migration failure on start | `prisma migrate deploy` runs before the server; Render keeps the last healthy deploy if the new one fails health checks. |
| `initialDeployHook` fails or does not run | Seed manually from a machine that can reach Neon, or run a temporary one-off Render job; the admin upsert is idempotent. |
| Catalogue is empty or all events are past | Create future events through the existing admin UI after deployment; no schema or seed-script change. |
| Neon project shared with other work | Confirmed dedicated to this assessment; password rotation is safe. |

## Decisions made by the builder

- **Render region Singapore**, matching the Neon database's `ap-southeast-1` region.
- **Blueprint over manual service setup** so the service settings are reviewable in git.
- **Gated CLI deploy for Vercel** rather than Git auto-deploy, because the requirement is CD after CI, not deploy-on-push.
- **Keep-alive included** (can be removed in one commit if unwanted).
- **No custom domain**, default platform domains only.
- **No extra smoke job initially**; verification is manual/curl plus the live Playwright probe, avoiding flaky waits on Render's asynchronous deploy hook.
- **No application code changes**; if a CORS allowlist or health payload change becomes necessary, it is a separate test-first change.
- **Same admin email, new password**: the idempotent seed overwrites the exposed admin account rather than leaving an old privileged account behind; a different email would require deleting or demoting the old one.
- **Seed primarily on Render** (`initialDeployHook`) so deployment does not depend on the operator's local Neon connectivity.
- **Admin verification is operator-run by default** unless credentials are supplied locally; the agent does not ask for the new admin password in chat.

## What is left to the builder

Exact Vercel CLI major pin, project/service names, workflow step syntax, YAML/JSON validation method, `docs/DEPLOYMENT.md` wording, and the live verification script. All are implementation details inside the constraints above.
