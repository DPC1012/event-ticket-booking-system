# Deployment Guide

The production setup is free-tier: the React SPA on Vercel, the Express API on Render, and PostgreSQL on Neon. GitHub Actions is the only thing that deploys production, and only after the backend, frontend, and E2E suites pass.

## Architecture

```text
Reviewer browser
  ├── https://<vercel-project>.vercel.app        React SPA (Vercel CDN)
  └── fetch https://<render-service>.onrender.com/api
            └── Express + Prisma ── pooled ──► Neon PostgreSQL
                                      direct ──► prisma migrate deploy

GitHub
  pull request ──► Backend + Frontend + E2E (deploy jobs skipped)
  push to main ──► the same three jobs, then:
                     deploy-backend  (Render deploy hook, tested commit)
                     deploy-frontend (Vercel prebuilt production deploy)
```

The Render service sleeps after 15 minutes without traffic; the first request afterwards can take 30–60 seconds. `.github/workflows/keep-alive.yml` pings `/health` every 10 minutes to keep it warm and still fits the 750 free monthly hours.

## Prerequisites

- The repository with `render.yaml`, `frontend/vercel.json`, and the workflows on the branch you deploy.
- A Neon PostgreSQL project dedicated to this application.
- A free [Render](https://render.com) account and a free [Vercel](https://vercel.com) account.
- Node.js 24 and npm locally (used by the seed fallback and by `npx vercel`).
- The [GitHub CLI](https://cli.github.com/) (`gh`) for adding secrets and watching runs.
- Repository admin access to create secrets, a variable, and the `production` environment.

## 1. Rotate credentials

Rotate anything that has ever appeared in chat, logs, screenshots, or the exported AI sessions:

1. In the Neon console, reset the project's database password and copy the new pooled and direct connection strings.
2. Generate a new admin password (for example with a password manager). Do not reuse the old one.
3. Do not reuse the old JWT secret; Render generates a fresh one below.

Never commit these values. The repository and its history must stay free of real credentials.

## 2. Render backend

1. In Render, choose **New → Blueprint**, select this repository, and pick the branch that contains `render.yaml` (the feature branch before the first merge, then `main`).
2. Render prompts for the values marked `sync: false` in `render.yaml`:
   - `DATABASE_URL` — Neon **pooled** URL, including `sslmode=require&pgbouncer=true`.
   - `DIRECT_URL` — Neon **direct** URL (`sslmode=require`), used by `prisma migrate deploy`.
   - `CORS_ORIGIN` — the Vercel production origin, for example `https://<vercel-project>.vercel.app` (exact scheme and host, no trailing slash). You can set it after step 3 and redeploy.
   - `ADMIN_EMAIL` — keep the existing admin email so the idempotent seed replaces the exposed account instead of creating a second admin.
   - `ADMIN_PASSWORD` — the new password from step 1.
3. Confirm `JWT_SECRET` shows as generated, and that `NODE_ENV=production`, `NODE_VERSION=24`, `BCRYPT_ROUNDS=12`, `JWT_EXPIRES_IN=24h`, and `ADMIN_NAME=Admin` came from the blueprint.
4. Create the service and wait for the first deploy. `prisma migrate deploy` runs on every boot.
5. Check `https://<render-service>.onrender.com/health`. It must return `{"status":"ok"}`.
6. `initialDeployHook` runs `npm run seed:admin` once after the first successful deploy, using the service's environment, so the admin exists without local database access. If it did not run, use a one-off Render job (or a machine that can reach Neon) with the same environment values to run `npm run seed:admin`; the upsert is idempotent.
7. Keep auto-deploy **off** (`autoDeployTrigger: off`). The deploy hook in CI is the only production trigger.

If the pooled host is unreachable from Render, temporarily point runtime `DATABASE_URL` at the direct URL and keep `DIRECT_URL` for migrations. Return to the pooled URL once the network issue clears.

## 3. Vercel frontend

1. Import this repository as a Vercel project.
2. Set **Root Directory** to `frontend`. The framework preset should resolve to Vite; `frontend/vercel.json` pins the build command, `dist` output, and the SPA rewrite.
3. Add the production environment variable `VITE_API_BASE_URL=https://<render-service>.onrender.com/api`. Vite bakes this in at build time, so changing it requires a new deployment. Do not mark it Sensitive: `vercel pull` cannot download sensitive values and writes a `[SENSITIVE]` placeholder that Vite would bake into the bundle. The CI workflow rewrites this value from `BACKEND_URL` before building, so the bundle stays correct either way.
4. Deploy once so the production domain exists, then set that domain as Render's `CORS_ORIGIN` and restart the backend.
5. **Disconnect the Git integration** (Settings → Git → Disconnect). Vercel must not build on push; the gated workflow owns production. CLI deployments keep working after disconnecting.
6. Copy **Project ID** and **Team ID** from Settings → General for the GitHub secrets below.

`vercel.json` lives in `frontend/` because that is the project root. Vercel serves existing files before applying the catch-all rewrite, so `/assets/*` keeps working while deep links such as `/my-bookings` return the SPA shell.

## 4. GitHub repository settings

Create the `production` environment (Settings → Environments → New environment), then add:

| Kind | Name | Value |
|---|---|---|
| Secret | `VERCEL_TOKEN` | Vercel account token (Account Settings → Tokens). Treat as a credential. |
| Secret | `VERCEL_ORG_ID` | Vercel Team ID |
| Secret | `VERCEL_PROJECT_ID` | Vercel Project ID |
| Secret | `RENDER_DEPLOY_HOOK_URL` | Render service → Settings → Deploy Hook. Treat as a credential. |
| Variable | `BACKEND_URL` | `https://<render-service>.onrender.com` (no trailing slash) |

The deploy hook URL contains its own query key; CI appends `&ref=<commit>` so Render deploys exactly the commit the tests validated.

## 5. Bootstrap order

The order matters because the frontend needs the API URL and the API needs the frontend origin:

1. Rotate the Neon password and choose the new admin password (section 1).
2. Create the Render service and set its environment (section 2).
3. Create the Vercel project, set `VITE_API_BASE_URL`, and deploy once (section 3).
4. Set Render's `CORS_ORIGIN` to the Vercel production origin and restart the backend.
5. Add the GitHub secrets and variable (section 4).
6. Confirm the admin seed ran and the live API responds.
7. Merge to `main`. CI runs the three suites; only then do the deploy jobs run.
8. Verify the live app with the commands below and update `README.md`/`TEST_REPORT.md` with the URLs and results.

## 6. What CI/CD does

| Trigger | Behaviour |
|---|---|
| Pull request to `main` | Backend, Frontend, and E2E run. `Deploy backend` and `Deploy frontend` are skipped. |
| Push to `main` | The same three jobs run. If all pass, `Deploy backend` fires the Render hook for the tested commit, then `Deploy frontend` builds and deploys the Vercel production bundle. |
| New push while a deploy is running | The running deploy finishes; a newer pending deploy supersedes an older pending one. Deploys never interleave. |
| Missing deploy secret | The deploy job fails immediately with `::error::<name> is not set`; nothing is deployed. |
| Schedule / manual | `keep-alive.yml` pings the backend every 10 minutes when `BACKEND_URL` is set. |

The `production` environment records each deployment and its commit.

## 7. Verification

Replace `<backend>` and `<frontend>` with the real origins.

```bash
curl -fsS https://<backend>/health
# {"status":"ok"}

curl -i -X OPTIONS https://<backend>/api/auth/login \
  -H "Origin: https://<frontend>" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type"
# 204 with access-control-allow-origin: https://<frontend>

curl -I https://<frontend>/my-bookings
# 200 text/html (SPA fallback)

curl -I https://<frontend>/assets/<hashed-file>.js
# 200 and a JavaScript content type, not text/html
```

Open the app and confirm:

1. Register a fresh user and land on the upcoming-events dashboard.
2. Search and filter events; open an event; book one seat.
3. Check My Bookings: status `CONFIRMED`, total based on the event price at booking time.
4. Refresh the page; the session survives.
5. Cancel the booking; status becomes `CANCELLED` and the seat returns to the event.
6. Operator only: log in as admin, create a disposable future event, add seats, then delete it before any booking exists.

Use a temporary Playwright script for steps 1–5 if you want them automated; do not commit it. Confirm the built bundle references `https://<backend>/api` and not `localhost:3000`.

## 8. Rollback

- **Frontend:** Vercel keeps immutable deployments. Promote the previous production deployment in the dashboard, or re-run the workflow from an earlier commit.
- **Backend:** Render keeps deploy history; roll back to the previous deploy from the service's Deploys page. Rollback is not automatic after a destructive migration; future migrations should stay backward compatible for one release.
- **Pipeline:** disabling the two deploy jobs stops CD without touching either service.

## 9. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| First request takes 30–60 s | Render free service was asleep. Wait; the keep-alive workflow reduces this. |
| Frontend calls `localhost:3000` | `VITE_API_BASE_URL` was missing at build time. Set it in Vercel production and redeploy. |
| Bundle contains `[SENSITIVE]` / app fails with a network error | `VITE_API_BASE_URL` is marked Sensitive in Vercel, so `vercel pull` wrote a placeholder. The workflow rewrites it from `BACKEND_URL` before the build; also un-mark it Sensitive in the project settings. |
| Browser shows a CORS error | `CORS_ORIGIN` must exactly match the Vercel origin (scheme + host, no trailing slash). Restart the backend after changing it. |
| Deep link returns 404 | `frontend/vercel.json` is missing from the deployed root, or the Vercel Root Directory is not `frontend`. |
| Render deploy fails on start | Read the deploy log. `prisma migrate deploy` must reach `DIRECT_URL`; the server must bind Render's `PORT`. |
| Seed did not run | `initialDeployHook` runs once; run `npm run seed:admin` with the service environment from a one-off Render job or a machine that can reach Neon. |
| Scheduled keep-alive stops | GitHub disables schedules after 60 days without repository activity; run `gh workflow run keep-alive.yml` to re-enable. |
| Vercel built on push without tests | The project's Git integration is still connected. Disconnect it; the workflow owns production. |
