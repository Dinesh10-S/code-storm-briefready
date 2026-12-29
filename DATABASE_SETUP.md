# BriefReady 2.0 — PostgreSQL setup and verification

## Current behaviour

BriefReady remains local-first when `DATABASE_URL` is blank. AI analysis works without PostgreSQL, while project synchronization endpoints return `503 PERSISTENCE_NOT_CONFIGURED`. This is intentional; it does not indicate an AI failure.

When `DATABASE_URL` is configured, the server connects at startup, acquires a PostgreSQL advisory lock, applies the versioned workspace schema migration, and checks the database. The migration runner records the migration filename and SHA-256 checksum in `briefready_schema_migrations`. Do not edit a migration after it has been applied; add a new numbered migration instead.

## Option A — Local PostgreSQL with Docker Desktop

1. Install and start Docker Desktop for Windows.
2. From the repository root, copy `.env.docker.example` to `.env.docker` if you want to customise the local database credentials.
3. Start PostgreSQL (use the env file explicitly so Compose reads those settings):

```powershell
docker compose --env-file .env.docker up -d postgres
docker compose --env-file .env.docker ps
```

4. In `server/.env`, set:

```env
DATABASE_URL=postgresql://briefready:briefready_local_only@localhost:5432/briefready
DATABASE_SSL=false
DATABASE_SSL_REJECT_UNAUTHORIZED=true
DATABASE_CONNECTION_TIMEOUT_MS=10000
DATABASE_POOL_MAX=8
```

If you changed the Docker Compose user, password or database name, update the URI to match. URL-encode special characters in a password. The bundled password is for local development only.

5. From `server/`, run:

```powershell
npm install
npm run db:check
npm run db:migrate
npm test
npm run dev
```

`db:migrate` is safe to run more than once. The application also checks/applies pending migrations when it starts.

6. Open `http://localhost:5000/api/health`. A successful database connection should report `persistenceConfigured: true`, `persistenceReady: true` and `database.ready: true`. Do not share connection strings or credentials when sharing the health response.

7. Start the frontend in a second terminal. Save a test project, refresh the browser and confirm that the project appears after it is fetched from the server. Also test version creation and restoration.

## Option B — Managed PostgreSQL

Create a PostgreSQL database with your selected provider and obtain its application connection URI. Store that URI only in the backend environment (`server/.env` locally or the backend hosting dashboard in production). Never add it to `client/.env`, a `VITE_` variable, source code, screenshots or Git.

For a managed database, set `DATABASE_SSL=true` when the provider requires TLS and keep `DATABASE_SSL_REJECT_UNAUTHORIZED=true` unless the provider documents a different certificate setup. Prefer the provider's verified CA configuration instead of disabling certificate validation.

Then run `npm run db:check` and `npm run db:migrate` from `server/`. If connectivity fails, check the provider's IP allowlist, database user permissions, SSL mode, password URL encoding and network access.

## Database checks

`npm run db:check` reports whether `DATABASE_URL` is configured, tests the connection, prints only the database name, database user and PostgreSQL version, and checks for the main project table and migration history table. It never prints the connection URI.

`npm run db:migrate` connects and applies pending migrations using the same repository migration logic as the application.

## What the current workspace storage is — and is not

The current `X-Workspace-Id` value is an anonymous browser namespace, not an authenticated user identity. It provides basic separation between browser workspaces, but it is not sufficient for confidential customer data or public multi-user collaboration. Before production use with real client data, implement authentication, server-side authorization, workspace membership, ownership checks and a project-sharing policy.

The current project snapshot, version, review and activity APIs are suitable for a hackathon prototype. Some decision notes/call drafts remain inside the local project snapshot; the database does not make the app a real-time collaborative editor.
