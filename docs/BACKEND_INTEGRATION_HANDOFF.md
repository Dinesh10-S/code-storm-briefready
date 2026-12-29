# BriefReady 2.0 — Backend / API / Integration Handoff

**Owner:** VP Mithramoorthy  
**Team:** CODE STORM  
**Compatibility target:** Dinesh's merged frontend PR #1 and UX enhancement PR #2 (`feat/briefready-ux-2-polish`)

## 1. What this integration changes

This backend integration preserves the teammate implementation and adds a PostgreSQL-backed workspace persistence layer. The existing `POST /api/analyze` pipeline remains the analysis contract; the new persistence APIs store the project workspace so the interface can recover saved projects and version checkpoints across browser restarts in the same browser workspace.

The backend uses Node's built-in HTTP server and existing validation/analysis modules. It does not replace those modules with a new Express application.

## 2. Existing teammate-owned functionality preserved

- **Dinesh — Frontend:** landing page, dashboard, projects, analysis, requirement board, evidence audit, client questions, dependency/impact screens, brief builder, version history, client review, export, settings and the Phase 1–4 UX enhancements.
- **Jaiaditya — AI Analysis:** Gemini request analysis, prompt/schema generation, normalized structured output, classification suggestions, questions, impacts and dependency candidates.
- **Charan — Evidence Verification:** quote/evidence auditing, unsupported requirement checks, duplicate and conflict validation, requirement mapping and regression validation.
- **VP — Backend / API / Integration:** shared API contract, project/version persistence, database initialization, API error handling, persistence integration, health readiness and release configuration.

## 3. Runtime structure

```text
client/                  React + Vite frontend
server/src/server.js     HTTP routes, CORS, security headers and error handling
server/src/index.js      environment loading, optional database initialization and shutdown
server/src/persistence/  PostgreSQL repository and workspace API routes
server/migrations/       Idempotent PostgreSQL schema
server/tests/            Backend and persistence route tests
client/src/services/     Analysis API, persistence API and project synchronization
```

## 4. Analysis API compatibility

`POST /api/analyze` remains unchanged and accepts:

```json
{
  "requestText": "Original client project request",
  "projectType": "Website"
}
```

The response retains the required keys expected by the frontend: `originalRequest`, `summary`, `requirements`, `clientQuestions`, and `deliverables`. Requirement `status` values remain `CONFIRMED`, `UNCLEAR`, or `MISSING`. Priority (`BLOCKER`, `HIGH`, `LATER`) stays separate from status. Optional intelligence fields remain additive.

The backend continues to validate model output and independently audit evidence against `originalRequest`. Do not bypass `evidenceAuditor.js` or the validation-quality gate when adding features.

## 5. PostgreSQL persistence

Set `DATABASE_URL` to enable persistence. Project snapshots use a separate `MAX_PERSISTENCE_BODY_BYTES` limit (default 2 MB) so autosaved analysis and local draft state can be stored without changing the smaller analysis request limit. During startup the server loads `server/migrations/001_workspace_persistence.sql` and executes the idempotent table/index definitions. The database driver is `pg`.

Tables:

| Table | Purpose |
|---|---|
| `briefready_projects` | Project metadata, original request, analysis and complete frontend `localDrafts` JSON |
| `briefready_project_versions` | Immutable version checkpoints and snapshots |
| `briefready_reviews` | Structured review decisions and notes |
| `briefready_question_answers` | Client answers to clarification questions |
| `briefready_project_events` | Project creation, version and explicit activity events |

`localDrafts` is intentionally stored as JSONB because Dinesh's UI already maintains decision ledger entries, intent timeline, acknowledged risks, acceptance criteria, test cases, notes and other evolving draft state. This preserves the existing frontend schema rather than creating a second copy of every draft type in relational tables.

## 6. Persistence API routes

Every persistence request requires `X-Workspace-Id`.

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/projects` | List workspace projects |
| POST | `/api/projects` | Create a project |
| GET | `/api/projects/:id` | Get project |
| PATCH | `/api/projects/:id` | Partially update project |
| PUT | `/api/projects/:id` | Upsert complete project snapshot (frontend autosync) |
| DELETE | `/api/projects/:id` | Delete project and dependent records |
| GET | `/api/projects/:id/versions` | List versions |
| POST | `/api/projects/:id/versions` | Create a checkpoint |
| POST | `/api/projects/:id/versions/:versionId/restore` | Restore checkpoint into current project |
| POST | `/api/reviews` | Create or update a stable-ID review draft |
| PATCH | `/api/reviews/:id/decision` | Record a decision for a requirement |
| POST | `/api/questions/:id/answer` | Store a client clarification answer |
| POST | `/api/projects/:id/decisions` | Update requirement decision ledger |
| GET/POST | `/api/projects/:id/activity` | List or append activity events |

Project, review and version resources are scoped by both `workspace_id` and their resource ID. Project deletion cascades to versions, reviews, answers and events.

## 7. Frontend synchronization behaviour

- The frontend keeps browser local storage as the immediate local cache and offline fallback.
- A stable anonymous workspace namespace is created in browser local storage and sent as `X-Workspace-Id`.
- On startup, the client retrieves remote projects and merges them into the local project list. Local projects not yet present remotely are uploaded.
- Changes to an active saved project are debounced and mirrored to PostgreSQL through the project upsert API. Writes are serialized per project to avoid an older pending snapshot finishing after a newer one.
- Remote deletions are immediate when the database is reachable; otherwise a local tombstone is queued and retried before remote projects are imported on the next startup.
- Version snapshots are mirrored remotely using the same version ID as the local checkpoint, then merged back by stable ID.
- Client review drafts are mirrored to the review table with a stable project-scoped review ID to avoid creating a new row on every autosave.
- Other frontend draft structures are retained inside the project's `localDrafts` JSONB field. The explicit question-answer endpoint is ready for a future client answer input; the current question-note UI is not silently treated as a client answer.
- If persistence is unconfigured/offline, local browser storage continues to work. The API surfaces a clear persistence error; the UI does not delete the local copy.

## 8. Security and workspace limitation

`X-Workspace-Id` is an anonymous browser namespace, not authentication, authorization or a secure tenant boundary. It allows one browser profile to find its own demo records but it does not provide secure cross-user access control or shared access between devices. Do not store confidential client data in a public demo with this mechanism alone.

Before production use, add authenticated users, server-side project ownership, authorization checks on every resource, secure session handling, audit access controls, retention rules and appropriate encryption. Never expose `GEMINI_API_KEY` in frontend variables or commit it to source control.

## 9. Local setup

### Backend

```powershell
cd server
npm install
Copy-Item .env.example .env
```

Set the following in `server/.env`:

```env
PORT=5000
HOST=127.0.0.1
GEMINI_API_KEY=YOUR_KEY
GEMINI_MODEL=gemini-3.5-flash-lite
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE
DATABASE_SSL=true
DATABASE_SSL_REJECT_UNAUTHORIZED=true
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Use a PostgreSQL database you control. Keep credentials out of Git and chat logs. If PostgreSQL is not ready, leave `DATABASE_URL` unset; analysis/local storage remain available and persistence APIs return `503 PERSISTENCE_NOT_CONFIGURED`.

```powershell
npm test
npm run dev
```

### Frontend

```powershell
cd client
npm ci
npm test
npm run dev
```

Open `http://127.0.0.1:5173/`. If the backend runs on a different origin, set `VITE_API_BASE_URL` in `client/.env` and ensure that exact frontend origin is listed in `ALLOWED_ORIGINS`.

## 10. Deployment checklist

Backend host (Render or equivalent):

- Root directory: `server`
- Build command: `npm install`
- Start command: `npm start`
- Set `HOST=0.0.0.0`
- Set `GEMINI_API_KEY`
- Set `DATABASE_URL`
- Set database SSL settings required by provider; keep certificate verification enabled where supported
- Set `ALLOWED_ORIGINS` to the exact production frontend origin
- Confirm `/api/health` returns `status: ok`, `persistenceConfigured: true` and `persistenceReady: true`

Frontend host (Vercel or equivalent):

- Root directory: `client`
- Build command: `npm run build`
- Output directory: `dist`
- Set `VITE_API_BASE_URL` to the backend origin

After deployment, test the full browser-to-API-to-PostgreSQL path with a harmless sample project. A successful health check alone does not prove project persistence or Gemini analysis works end-to-end.

## 11. Verification performed on the integrated source snapshot

- Backend automated tests: **32 passed**.
- Frontend automated tests: **36 passed**.
- `node --check` across backend source and tests: passed.
- Babel parser check for `client/src/App.jsx`: passed.
- Local HTTP health endpoint: returned `status: ok`; database and AI correctly reported unconfigured in the isolated test environment.
- Persistence endpoint with no database: correctly returned `503 PERSISTENCE_NOT_CONFIGURED`.

Not verified in this environment:

- A live PostgreSQL connection/migration, because no database credentials/service were supplied.
- Live Gemini analysis, because no API key was configured in this clean copy.
- Production Vite build on this host: the supplied `node_modules` tree came from Windows and its esbuild platform binary is not compatible with this Linux environment. Reinstall dependencies on the target platform (`npm ci`) before judging the build.
- Actual production deployment or GitHub push. No remote repository was modified by this handoff.

## 12. Remaining implementation notes

1. The current frontend's client question screen stores question notes and related draft information locally; do not treat a note as a client answer. Wire `POST /api/questions/:id/answer` when a real answer input is introduced.
2. Review state is mirrored both inside `localDrafts` and into the structured review table when review data exists.
3. The current anonymous workspace mechanism is suitable only for hackathon demonstration. Add authentication before real client collaboration.
4. The clean handoff excludes `.env`, `.git`, `node_modules` and build output. Reinstall dependencies and provide secrets through environment configuration.
