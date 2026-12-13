# Deployment & CD Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish the React SPA on Vercel and the Express API on Render against the existing Neon database, with a GitHub Actions pipeline that deploys only after Backend, Frontend, and E2E tests pass.

**Architecture:** Vercel serves the static Vite build from its CDN and rewrites unknown paths to `index.html`; Render runs the existing long-lived Express process, runs `prisma migrate deploy` on boot, and seeds the admin once via `initialDeployHook`. GitHub Actions keeps the three existing test jobs and adds two `main`-only deploy jobs gated behind `e2e`: a Render deploy hook pinned to the tested commit, then a Vercel prebuilt production deploy.

**Tech Stack:** GitHub Actions, Render Blueprint (`render.yaml`), Vercel CLI 69, Vite 8, Neon PostgreSQL, Node 24.

**Spec:** `docs/superpowers/specs/2026-12-13-deployment-cicd-design.md`

## Global Constraints

- **No changes to application source, Prisma schema, API contract, UI, or existing tests.** Only hosting config, workflows, and docs change.
- **Deploy from `main` only**, after `backend`, `frontend`, and `e2e` succeed; deploy jobs use `environment: production`.
- **Free tiers only**, one Render web service, region `singapore`, plan `free`, Node `24`.
- **Vercel CLI pinned to major 69** (`vercel@69`); Vite build output `frontend/dist`.
- **Never write real credentials** into the repo, workflow output, docs, or commits. Secret values come from GitHub/Render/Vercel settings.
- **Deploy jobs must be skipped on pull requests** and must fail loudly if a required secret is empty.
- **Existing CI job names and behaviour stay unchanged**: `Backend`, `Frontend`, `E2E`.
- **Commit trailer** on every commit: `Co-authored-by: OpenCode (DeepSeek V4.1 Flash) <AI@users.noreply.github.com>`.

## Preparation

- [ ] Create the working branch from `main` before Task 1: `git switch -c feat/deployment main`. The design and this plan are untracked and travel with the branch; Task 6 commits them. `main` and `origin/main` are both at `cae0fe6` when this plan starts.

## Review Focus

1. **A pull request (including a fork PR) reaches a deploy job.** Expected: deploy jobs are `skipped`, never queued or failing for lack of secrets. Pinned in Task 3 (job `if` guard) and Task 6 step 5 (observed run).
2. **A deploy secret is missing or empty.** Expected: the deploy job fails immediately with a named error, rather than deploying a stale build or silently succeeding. Pinned in Task 3 (explicit guard step).
3. **`VITE_API_BASE_URL` is not set during the Vercel build.** Expected: production never falls back to `http://localhost:3000/api`. Pinned in Task 2 step 4 (grep the built bundle) and Task 7 (live origin check).
4. **A deep link such as `/my-bookings` is refreshed, while `/assets/*` must keep serving real files.** Expected: deep links return `index.html`; hashed assets return JavaScript, not HTML. Pinned in Task 2 (rewrite assertion) and Task 7 (curl checks).
5. **Two pushes to `main` overlap.** Expected: an in-progress deploy finishes, the older pending deploy is superseded, and deploys never interleave. Pinned in Task 3 (job-level concurrency with `cancel-in-progress: false`).

---

### Task 1: Render Blueprint

**Files:**
- Create: `render.yaml`
- Test: none committed; validated by the commands below.

**Interfaces:**
- Consumes: backend scripts `build` (`tsc -p tsconfig.build.json`), `start` (`node dist/server.js`), `seed:admin` (`tsx prisma/seed.ts`); health route `GET /health`.
- Produces: Render service `incubyte-events-api` with env var names `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `NODE_ENV`, `NODE_VERSION`, `BCRYPT_ROUNDS`, `JWT_EXPIRES_IN`; public URL `<service>.onrender.com` consumed by Tasks 3, 5, and 7.

- [ ] **Step 1: Write `render.yaml`**

```yaml
services:
  - type: web
    name: incubyte-events-api
    runtime: node
    rootDir: backend
    region: singapore
    plan: free
    autoDeployTrigger: off
    buildCommand: npm ci --include=dev && npx prisma generate && npm run build
    startCommand: npx prisma migrate deploy && node dist/server.js
    initialDeployHook: npm run seed:admin
    healthCheckPath: /health
    envVars:
      - key: NODE_ENV
        value: production
      - key: NODE_VERSION
        value: "24"
      - key: BCRYPT_ROUNDS
        value: "12"
      - key: JWT_EXPIRES_IN
        value: 24h
      - key: ADMIN_NAME
        value: Admin
      - key: DATABASE_URL
        sync: false
      - key: DIRECT_URL
        sync: false
      - key: CORS_ORIGIN
        sync: false
      - key: ADMIN_EMAIL
        sync: false
      - key: ADMIN_PASSWORD
        sync: false
      - key: JWT_SECRET
        generateValue: true
```

`autoDeployTrigger: off` keeps Render from deploying on every push; the deploy hook in Task 3 is the only production trigger. `initialDeployHook` runs once after the first successful deploy, with the service's environment, so the admin seed does not need local Neon access.

- [ ] **Step 2: Verify the YAML parses**

Run: `npx --yes js-yaml render.yaml > $null; $LASTEXITCODE`
Expected: `0` (no parse error).

- [ ] **Step 3: Verify the pinned values and the absence of secrets**

Run:

```powershell
$y = Get-Content render.yaml -Raw
foreach ($needle in @('autoDeployTrigger: off','initialDeployHook: npm run seed:admin','healthCheckPath: /health','rootDir: backend','region: singapore','plan: free','generateValue: true','sync: false','DATABASE_URL','DIRECT_URL','CORS_ORIGIN','ADMIN_EMAIL','ADMIN_PASSWORD')) {
  if ($y -notmatch [regex]::Escape($needle)) { throw "missing $needle" }
}
if ($y -match 'postgres(ql)?://') { throw 'connection string found in blueprint' }
Write-Output 'render.yaml OK'
```

Expected: `render.yaml OK`.

- [ ] **Step 4: Commit**

```bash
git add render.yaml
git commit -m "build(deploy): add Render blueprint for the API

Declare the free Singapore web service, migrate-on-start, one-time admin seed, and the environment contract. Render auto-deploy stays off so the gated hook owns production."
```

Append the co-author trailer from Global Constraints.

---

### Task 2: Vercel SPA configuration

**Files:**
- Create: `frontend/vercel.json`
- Modify: `.gitignore` (add the Vercel CLI state directory)

**Interfaces:**
- Consumes: frontend `npm run build`; `VITE_API_BASE_URL` production env (baked at build time).
- Produces: `rewrites` from any path to `/index.html`; production API origin baked into the bundle.

- [ ] **Step 1: Write `frontend/vercel.json`**

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

The project root is `frontend`, so these paths are relative to it. Vercel serves an existing file before applying the catch-all rewrite, so hashed assets under `/assets/*` still resolve.

- [ ] **Step 2: Ignore the Vercel CLI state**

Add `.vercel/` to `.gitignore` (next to the other tool directories). Do not ignore `frontend/vercel.json`.

- [ ] **Step 3: Verify JSON and rewrite shape**

Run:

```powershell
node -e "const c=require('./frontend/vercel.json'); if (c.framework!=='vite'||c.outputDirectory!=='dist'||c.rewrites.length!==1||c.rewrites[0].destination!=='/index.html') process.exit(1); console.log('vercel.json OK')"
```

Expected: `vercel.json OK`.

- [ ] **Step 4: Prove the API URL is baked into a production build**

Run from `frontend`:

```powershell
$env:VITE_API_BASE_URL='https://example.invalid/api'
npm run build
Select-String -Path 'dist/assets/*.js' -SimpleMatch 'https://example.invalid/api' | Select-Object -First 1
Remove-Item Env:VITE_API_BASE_URL
```

Expected: at least one match in a built JavaScript asset. This proves the production API origin comes from the build-time environment, not a runtime default.

- [ ] **Step 5: Commit**

```bash
git add frontend/vercel.json .gitignore
git commit -m "build(deploy): configure Vercel SPA hosting

Add the Vite preset, dist output, and index.html fallback, and ignore local Vercel CLI state."
```

Append the co-author trailer.

---

### Task 3: Gated deploy jobs in CI

**Files:**
- Modify: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: `needs: [e2e]`, secrets `RENDER_DEPLOY_HOOK_URL`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`; Vercel production env `VITE_API_BASE_URL`; Render service from Task 1.
- Produces: jobs `deploy-backend` and `deploy-frontend`, serialized through the `deploy-production` concurrency group; production URLs consumed by Tasks 5–7.

- [ ] **Step 1: Add the two deploy jobs to `.github/workflows/ci.yml`**

Append after the existing `e2e` job, at the same indentation as `backend`, `frontend`, and `e2e`:

```yaml
  deploy-backend:
    name: Deploy backend
    runs-on: ubuntu-latest
    needs: [e2e]
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    environment: production
    concurrency:
      group: deploy-production
      cancel-in-progress: false
    steps:
      - name: Trigger Render deploy
        env:
          RENDER_DEPLOY_HOOK_URL: ${{ secrets.RENDER_DEPLOY_HOOK_URL }}
        run: |
          if [ -z "$RENDER_DEPLOY_HOOK_URL" ]; then
            echo "::error::RENDER_DEPLOY_HOOK_URL is not set"
            exit 1
          fi
          curl --fail-with-body --silent --show-error --retry 3 \
            -X POST "${RENDER_DEPLOY_HOOK_URL}&ref=${GITHUB_SHA}"

  deploy-frontend:
    name: Deploy frontend
    runs-on: ubuntu-latest
    needs: [e2e, deploy-backend]
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    environment: production
    concurrency:
      group: deploy-production
      cancel-in-progress: false
    env:
      VERCEL_ORG_ID: ${{ secrets.VERCEL_ORG_ID }}
      VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - name: Check deployment configuration
        env:
          VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}
        run: |
          for name in VERCEL_TOKEN VERCEL_ORG_ID VERCEL_PROJECT_ID; do
            if [ -z "${!name}" ]; then
              echo "::error::$name is not set"
              exit 1
            fi
          done
      - name: Pull production environment
        run: npx --yes vercel@69 pull --yes --environment=production --token="$VERCEL_TOKEN"
        env:
          VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}
      - name: Build production bundle
        run: npx --yes vercel@69 build --prod --token="$VERCEL_TOKEN"
        env:
          VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}
      - name: Deploy production bundle
        run: npx --yes vercel@69 deploy --prebuilt --prod --token="$VERCEL_TOKEN"
        env:
          VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}
```

Job-level concurrency (rather than workflow-level) keeps test jobs unconstrained while ensuring only one deploy runs at a time; `cancel-in-progress: false` lets a started deploy finish, and a newer pending run supersedes the older pending one. The `&ref=${GITHUB_SHA}` deploys the exact commit the tests validated. The hook URL and token are never echoed.

- [ ] **Step 2: Verify the workflow parses**

Run: `npx --yes js-yaml .github/workflows/ci.yml > $null; $LASTEXITCODE`
Expected: `0`.

- [ ] **Step 3: Verify the gate structure**

Run:

```powershell
$y = Get-Content .github/workflows/ci.yml -Raw
$required = @(
  'name: Deploy backend', 'needs: [e2e]',
  "if: github.event_name == 'push' && github.ref == 'refs/heads/main'",
  'environment: production', 'group: deploy-production', 'cancel-in-progress: false',
  'name: Deploy frontend', 'needs: [e2e, deploy-backend]',
  'RENDER_DEPLOY_HOOK_URL is not set', 'vercel@69', '--prebuilt --prod'
)
foreach ($needle in $required) {
  if ($y -notmatch [regex]::Escape($needle)) { throw "missing $needle" }
}
if ($y -match 'RENDER_DEPLOY_HOOK_URL: https://') { throw 'deploy hook hardcoded' }
Write-Output 'ci.yml OK'
```

Expected: `ci.yml OK`.

- [ ] **Step 4: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci(deploy): gate production deploys behind the test suite

Deploy the tested commit to Render, then ship the Vercel production build, only on main after backend, frontend, and E2E pass. Fail fast when deploy secrets are absent and serialize deploys."
```

Append the co-author trailer.

---

### Task 4: Backend keep-alive

**Files:**
- Create: `.github/workflows/keep-alive.yml`

**Interfaces:**
- Consumes: repository variable `BACKEND_URL` (public Render URL).
- Produces: scheduled `GET /health` every 10 minutes and a manual `workflow_dispatch` trigger.

- [ ] **Step 1: Write `.github/workflows/keep-alive.yml`**

```yaml
name: Keep backend warm

on:
  schedule:
    - cron: '*/10 * * * *'
  workflow_dispatch:

permissions:
  contents: read

jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: Ping the backend health endpoint
        env:
          BACKEND_URL: ${{ vars.BACKEND_URL }}
        run: |
          if [ -z "$BACKEND_URL" ]; then
            echo "BACKEND_URL is not set; skipping the keep-alive ping."
            exit 0
          fi
          curl --fail --silent --show-error --max-time 90 "${BACKEND_URL%/}/health"
```

Render free services spin down after 15 idle minutes; a 10-minute ping stays inside the 750 free monthly hours. GitHub disables scheduled workflows after 60 days without repository activity, so the manual trigger is the fallback.

- [ ] **Step 2: Verify the workflow parses and the guard exists**

Run:

```powershell
npx --yes js-yaml .github/workflows/keep-alive.yml > $null
if ($LASTEXITCODE -ne 0) { throw 'invalid YAML' }
$y = Get-Content .github/workflows/keep-alive.yml -Raw
foreach ($needle in @("cron: '*/10 * * * *'", 'workflow_dispatch', 'vars.BACKEND_URL', '/health')) {
  if ($y -notmatch [regex]::Escape($needle)) { throw "missing $needle" }
}
Write-Output 'keep-alive.yml OK'
```

Expected: `keep-alive.yml OK`.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/keep-alive.yml
git commit -m "ci(deploy): keep the free Render service warm

Ping the health endpoint every ten minutes when BACKEND_URL is configured, and allow a manual run."
```

Append the co-author trailer.

---

### Task 5: Deployment runbook and README pointer

**Files:**
- Create: `docs/DEPLOYMENT.md`
- Modify: `README.md` (add `## Deployment` after `## Frontend setup` or next to `## Running the tests`)

**Interfaces:**
- Consumes: names and values from `render.yaml`, `ci.yml`, and the secret matrix.
- Produces: the operator runbook used in Tasks 6–7.

- [ ] **Step 1: Write `docs/DEPLOYMENT.md`**

Include these sections, with the exact facts below:

1. **Architecture** — Vercel SPA → Render API → Neon; diagram from the spec.
2. **Prerequisites** — GitHub repo, Neon project, free Render and Vercel accounts, Node 24, `gh` CLI.
3. **Credential rotation** — rotate the Neon password in the Neon console; generate a new admin password and JWT secret; never commit them.
4. **Render setup** — New → Blueprint → repo → branch; set `DATABASE_URL` (pooled, `sslmode=require&pgbouncer=true`), `DIRECT_URL` (direct), `CORS_ORIGIN` (Vercel production origin), `ADMIN_EMAIL`, `ADMIN_PASSWORD`; confirm generated `JWT_SECRET`; wait for `/health`; `initialDeployHook` seeds the admin once. If the seed did not run, use a one-off Render job or a machine that can reach Neon; the seed is idempotent.
5. **Vercel setup** — import the repository as a project with Root Directory `frontend`, framework Vite, production `VITE_API_BASE_URL=https://<render-service>.onrender.com/api`; deploy once so the production domain exists. Then **disconnect the Git integration** (Settings → Git → Disconnect) so only the gated workflow deploys; CLI deploys do not need Git. Copy Project ID and Team ID from Settings → General for `VERCEL_PROJECT_ID`/`VERCEL_ORG_ID`. Vercel CLI always runs from the repository root, never inside `frontend`.
6. **GitHub settings** — secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `RENDER_DEPLOY_HOOK_URL`; repository variable `BACKEND_URL`; `production` environment.
7. **Bootstrap order** — rotate → Render → Vercel → `CORS_ORIGIN` → GitHub secrets → merge to `main` → verify.
8. **CD behaviour table** — PR runs tests and skips deploy; push to `main` deploys backend then frontend only after all tests pass.
9. **Verification commands** — health, CORS preflight, SPA deep link, asset request, Playwright probe, admin journey.
10. **Rollback** — Render deploy history; Vercel promote previous deployment; disable jobs/workflow.
11. **Troubleshooting** — cold start 30–60s, `VITE_API_BASE_URL` rebuilt only on deploy, CORS fails closed, pooled-host fallback to `DIRECT_URL`, migration failure keeps the last healthy deploy, scheduled workflow expiry.

Use `<placeholder>` tokens only for values the operator supplies; never include a real password, token, or connection string.

- [ ] **Step 2: Add the README pointer**

Add:

```markdown
## Deployment

The app is deployable on free tiers: React on Vercel, Express on Render, PostgreSQL on Neon.
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the full setup, CI/CD gate, and verification steps.
```

Do not invent live URLs here; Task 7 adds the `## Live demo` section once the domains exist.

- [ ] **Step 3: Verify the docs cover every secret and the files exist**

Run:

```powershell
foreach ($needle in @('VERCEL_TOKEN','VERCEL_ORG_ID','VERCEL_PROJECT_ID','RENDER_DEPLOY_HOOK_URL','BACKEND_URL','VITE_API_BASE_URL','CORS_ORIGIN','DATABASE_URL','DIRECT_URL','JWT_SECRET','ADMIN_PASSWORD')) {
  if (-not (Select-String -Path docs/DEPLOYMENT.md -SimpleMatch $needle -Quiet)) { throw "missing $needle" }
}
if (-not (Test-Path docs/DEPLOYMENT.md)) { throw 'runbook missing' }
Select-String -Path README.md -SimpleMatch 'docs/DEPLOYMENT.md' | Select-Object -First 1
Write-Output 'docs OK'
```

Expected: `docs OK` and the README link line.

- [ ] **Step 4: Commit**

```bash
git add docs/DEPLOYMENT.md README.md
git commit -m "docs(deploy): add the free-tier deployment runbook

Document credential rotation, Render and Vercel setup, the CI/CD gate, verification, rollback, and troubleshooting."
```

Append the co-author trailer.

---

### Task 6: Branch, PR, and the skipped-deploy proof

**Files:**
- No new files. Creates the `feat/deployment` branch and a pull request.

**Interfaces:**
- Consumes: all files from Tasks 1–5.
- Produces: PR run with `Backend`, `Frontend`, `E2E` green and `Deploy backend`, `Deploy frontend` skipped; the operator setup handoff.

- [ ] **Step 1: Commit the design and plan**

The branch already exists from Preparation; the two documents are still untracked.

```bash
git add docs/superpowers/specs/2026-12-13-deployment-cicd-design.md docs/superpowers/plans/2026-12-13-deployment-cicd.md
git commit -m "docs(deploy): record the deployment design and implementation plan"
```

Append the co-author trailer.

- [ ] **Step 2: Run the local gates**

Run from the repository root (backend tests need the local Postgres container on port 5433):

```powershell
cd backend; npm run lint; npm run typecheck; npm test; cd ..
cd frontend; npm run lint; npm run typecheck; npm test; npm run build; cd ..
```

Expected: backend 81 tests, frontend 51 tests, both typechecks and builds clean.

- [ ] **Step 3: Re-run the secret scan**

Run:

```powershell
git grep -nE 'npg_[A-Za-z0-9]+|postgres(ql)?://[^" ]*:[^" ]*@|JWT_SECRET=[A-Za-z0-9+/=]{16,}|ADMIN_PASSWORD=[^r]' -- . ':(exclude)*.lock' ':(exclude)docs/superpowers/plans/*'
```

Expected: no live credentials. Inspection may show placeholders in `.env.example`, tests, or redacted prompt exports; confirm each match is a placeholder before pushing.

- [ ] **Step 4: Push and open the PR**

```bash
git push -u origin feat/deployment
gh pr create --base main --head feat/deployment \
  --title "Deploy to Vercel and Render with a gated CD pipeline" \
  --body "Config and docs only: Render blueprint, Vercel SPA config, gated deploy jobs, keep-alive, and the deployment runbook. Deploy jobs stay skipped until the operator adds secrets. Local suites and builds are green; no application, schema, or test changes."
```

The body also states: deploy jobs are skipped until secrets exist; no app changes; local verification results.

- [ ] **Step 5: Prove the deploy jobs are skipped**

Run:

```bash
gh pr checks --watch
gh run list --branch feat/deployment --limit 1 --json databaseId --jq '.[0].databaseId'
gh run view <run-id> --json jobs --jq '.jobs[] | {name, conclusion}'
```

Expected: `Backend`, `Frontend`, `E2E` = `success`; `Deploy backend` and `Deploy frontend` = `skipped`.

- [ ] **Step 6: Operator provisioning (not agent-executable)**

Hand the operator the checklist from `docs/DEPLOYMENT.md`, in this order:

1. Rotate the Neon password and choose the new admin password/JWT secret.
2. Create the Render Blueprint from the `feat/deployment` branch; set the secret env values; confirm `/health`; confirm the admin seed ran.
3. Import the repo as a Vercel project with Root Directory `frontend`, production `VITE_API_BASE_URL`, deploy once, then disconnect Git so only the pipeline deploys.
4. Set `CORS_ORIGIN` on Render to the Vercel origin; restart/redeploy.
5. Add the four GitHub secrets and the `BACKEND_URL` variable.
6. Report only the two public URLs. Never paste tokens or passwords in chat.

Wait for the operator to confirm all six. Do not merge before this.

- [ ] **Step 7: Point Render at `main` if the blueprint was created from the feature branch**

Operator: Render Dashboard → service → Settings → Build & Deploy → branch `main`; ensure auto-deploy remains off. The deploy hook still overrides with the tested commit SHA.

---

### Task 7: Merge, deploy, verify live, and record the evidence

**Files:**
- Modify: `README.md` (add `## Live demo` with the public URLs)
- Modify: `TEST_REPORT.md` (add `## Deployment and CD verification`)
- Test: temporary Playwright probe in the temp directory, not committed.

**Interfaces:**
- Consumes: PR from Task 6, operator-provided URLs and admin credentials (operator-run only).
- Produces: deployed production system and dated evidence.

- [ ] **Step 1: Merge after the operator confirms secrets**

```bash
gh pr merge --squash --delete-branch
git switch main
git pull
gh run list --branch main --limit 1 --json databaseId --jq '.[0].databaseId'
gh run watch <run-id>
gh run view <run-id> --json jobs --jq '.jobs[] | {name, conclusion}'
```

Expected: all five jobs `success`; `Deploy backend` and `Deploy frontend` run only after `E2E`.

- [ ] **Step 2: Verify the API and CORS**

Replace `<backend>` and `<frontend>` with the real origins:

```powershell
Invoke-RestMethod 'https://<backend>/health'
curl.exe -s -D - -o NUL -X OPTIONS 'https://<backend>/api/auth/login' `
  -H 'Origin: https://<frontend>' `
  -H 'Access-Control-Request-Method: POST' `
  -H 'Access-Control-Request-Headers: content-type'
```

Expected: `{"status":"ok"}`; `access-control-allow-origin: https://<frontend>`; preflight status 204. Repeat with `Origin: https://evil.example` and expect no matching allow-origin header.

- [ ] **Step 3: Verify SPA routing and assets**

Fetch the deployed `index.html`, extract one `/assets/<file>.js` path, then:

```powershell
curl.exe -s -o NUL -w '%{http_code} %{content_type}\n' 'https://<frontend>/my-bookings'
curl.exe -s -o NUL -w '%{http_code} %{content_type}\n' 'https://<frontend>/assets/<file>.js'
```

Expected: `200 text/html` for the deep link; `200` and a JavaScript content type for the asset (not `text/html`). Then verify the bundle embeds the API origin and not the local fallback:

```powershell
curl.exe -s 'https://<frontend>/assets/<file>.js' | Select-String -SimpleMatch 'https://<backend>/api' | Select-Object -First 1
curl.exe -s 'https://<frontend>/assets/<file>.js' | Select-String -SimpleMatch 'localhost:3000' -Quiet
```

Expected: the first command matches; the second prints `False`.

- [ ] **Step 4: Run the live user journey**

Create a temporary Playwright script in `$env:TEMP\opencode` (do not commit it) using the installed `@playwright/test` from `frontend/node_modules`:

1. Open `https://<frontend>/register`; register a unique `review+<timestamp>@example.com` user.
2. Confirm the dashboard lists future events.
3. Open a future event, book 1 seat, confirm the success state and that the seat count decreases by 1.
4. Open My Bookings, confirm the booking is `CONFIRMED` with the event price total.
5. Reload the page; confirm the session survives.
6. Cancel the booking; confirm it becomes `CANCELLED` and the seat count is restored.

Expected: all six pass with no console errors and no failed `/api` responses other than expected 4xx.

- [ ] **Step 5: Operator-run admin journey**

Operator (never share the password): log in as admin, confirm the catalogue, create a disposable future event, add seats, confirm the count, then delete it before any booking exists. Record pass/fail.

- [ ] **Step 6: Verify the keep-alive workflow**

```bash
gh workflow run keep-alive.yml
gh run list --workflow=keep-alive.yml --limit 1
```

Expected: `success` after `BACKEND_URL` is set; the log must not print the URL's query string (there is none) or any secret.

- [ ] **Step 7: Record the live URLs and results**

In `README.md`, add after `## Features`:

```markdown
## Live demo

- **App:** https://<vercel-project>.vercel.app
- **API health:** https://<render-service>.onrender.com/health
- **API reference:** see the API summary in this README.

Free-tier note: the API sleeps after 15 minutes idle, so the first request can take 30–60 seconds.
```

In `TEST_REPORT.md`, add `## Deployment and CD verification` with dated rows for: CI gate (PR skipped, main deployed), live health, CORS allowed/denied, SPA deep link + asset, user journey, admin journey, keep-alive, and the operator's confirmation. Mark any item not run as **not run**, with the reason.

- [ ] **Step 8: Commit and push the evidence**

You are already on `main` from Step 1:

```bash
git add README.md TEST_REPORT.md
git commit -m "docs(deploy): record live URLs and production verification"
git push
```

Append the co-author trailer. This push intentionally runs the whole pipeline again and must stay green, proving CD on a normal change. Watch it via `gh run list --branch main --limit 1` and `gh run view <run-id> --json jobs --jq '.jobs[] | {name, conclusion}'`.

- [ ] **Step 9: Final state check**

```bash
git status --short
git log --oneline -3
gh run list --limit 1
```

Expected: clean tree; latest `main` run green; deploy jobs green.

---

## Self-Review

- **Spec coverage:** Render blueprint (Task 1), Vercel config (Task 2), gated CI/CD (Task 3), keep-alive (Task 4), runbook (Task 5), PR + skipped-deploy proof (Task 6), live verification and docs (Task 7). Rollback, bootstrap order, secret matrix, and troubleshooting live in the runbook.
- **Type consistency:** Secret/variable names match across `render.yaml`, `ci.yml`, `DEPLOYMENT.md`, `README.md`, and the spec matrix. Job ids `deploy-backend`/`deploy-frontend` and the `deploy-production` concurrency group are used consistently.
- **Review Focus coverage:** items 1–5 are pinned in Tasks 3, 6, 2, 2/7, and 3 respectively.
- **Proportion:** config and verification only; no application code is transcribed.
