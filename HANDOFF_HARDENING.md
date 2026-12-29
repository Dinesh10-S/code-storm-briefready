# BriefReady 2.0 — hardening and PostgreSQL handoff

## What changed in this handoff

### Analysis correctness
- Generic sensitive-data/access-control gaps are removed unless the original client request contains a relevant sensitive-data, account, payment-data, or access-control context.
- Audience/target-user gaps for websites and portfolios are treated as optional discovery items (`OPTIONAL`, `LATER`) rather than implementation blockers.
- A contact form explicitly described as emailing the requester now produces a missing recipient-address decision when no email address is included. No email vendor is assumed.
- Clarification wording better distinguishes a missing email recipient, optional audience discovery, and a delivery-window start date.

### PostgreSQL and persistence reliability
- Versioned SQL migration with advisory locking and SHA-256 checksum tracking.
- `npm run db:check` checks the configured URI without printing it.
- `npm run db:migrate` applies pending migrations using the same repository migration path used at startup.
- PostgreSQL configuration distinguishes configured from actually ready.
- If PostgreSQL is down at startup, BriefReady still starts for AI analysis; workspace persistence remains unavailable and the health endpoint reports that state.
- Transient database network failures in persistence routes return `503 PERSISTENCE_UNAVAILABLE` instead of a generic `500`; an analysis request remains functional even while the database health check is unavailable.
- Connection/query timeouts and a safe pool error logger are configured.
- Project creation and its initial activity event are atomic; updates lock the project row to avoid concurrent lost updates.
- Frontend startup checks PostgreSQL readiness before requesting remote projects, avoiding repeated expected 503 errors in local-only mode.

### Motion and UI polish
- Thin top-of-page scroll progress indicator.
- Scroll-triggered card and section reveal using IntersectionObserver.
- Low-opacity floating ambient bubbles/orbs.
- Page transition settle effect when changing workspace screens.
- Restrained card hover lift/3D tilt, emblem rotation, and icon micro-rotation.
- All decorative motion is disabled or reduced when `prefers-reduced-motion: reduce` is enabled; motion effects are non-interactive and pointer-safe.
- Scope readiness wording identifies a checks-passed rate, not a claim that the project is a percentage complete.
- Local-only project-storage messaging is explicit when server persistence is not configured.

## Test verification in this build environment

- Backend: `npm test` — 38 passed, 0 failed.
- Frontend targeted API/persistence/branding tests — 28 passed, 0 failed.
- Full frontend suite could not be completed here because the container's `npm ci` timed out and the partial dependency directory lacks `jspdf`. This is an environment/dependency-install limitation; rerun `npm ci` and `npm test` on the Windows development machine.
- Server source syntax checks passed with `node --check`.
- PostgreSQL live connection: NOT YET VERIFIED. `DATABASE_URL` was blank in the provided configuration; this build environment has no `psql`, Docker/Podman, or configured database URI. Migration and failure-handling paths are unit tested, but do not claim that the database is connected until `npm run db:check` succeeds on an actual PostgreSQL service.
- Frontend production build: not re-run in this container due incomplete dependency installation. The Windows machine previously built the frontend successfully; rerun after `npm ci` on the updated source.

## Start PostgreSQL locally with Docker Desktop (Windows PowerShell)

From the extracted repository root:

```powershell
Copy-Item .env.docker.example .env.docker
# Optional: edit .env.docker. Keep the included password local-only.
docker compose --env-file .env.docker up -d postgres
docker compose --env-file .env.docker ps
```

In `server/.env`, set:

```env
DATABASE_URL=postgresql://briefready:briefready_local_only@localhost:5432/briefready
DATABASE_SSL=false
DATABASE_SSL_REJECT_UNAUTHORIZED=true
DATABASE_CONNECTION_TIMEOUT_MS=10000
DATABASE_POOL_MAX=8
```

Then:

```powershell
cd server
npm install
npm run db:check
npm run db:migrate
npm test
npm run dev
```

A successful `/api/health` response must contain:

```json
{
  "persistenceConfigured": true,
  "persistenceReady": true,
  "database": { "ready": true }
}
```

Do not share `DATABASE_URL` or credentials. In Settings, press **Test Backend Connection**; it should display PostgreSQL as Connected. Save a test project, refresh the page, open it again, create a version, restore it, then test delete and review synchronization.

## Frontend local run

In a second PowerShell terminal:

```powershell
cd client
npm ci
npm test
npm run build
npm run dev
```

## Managed PostgreSQL

If using a hosted PostgreSQL provider, put its application URI only in `server/.env` or the backend hosting provider's secret environment variables. Use TLS settings required by that provider. Never use a `VITE_` variable for the database URI.

For Render, set `HOST=0.0.0.0`, use Render's supplied `PORT`, configure the actual frontend URL in `ALLOWED_ORIGINS`, and set the backend `DATABASE_URL` and SSL variables in Render's environment dashboard.

## Important security limitation

`X-Workspace-Id` is an anonymous browser namespace, not authentication. It separates casual browser workspaces but is not sufficient for confidential client data or public multi-user collaboration. Before production use with real customer records, add authenticated users, workspace membership, server-enforced ownership/authorization, rate limits per authenticated identity, and an explicit sharing policy. The current prototype is not a real-time collaborative editor.
