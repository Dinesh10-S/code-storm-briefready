# BriefReady 2.0 — Setup & Deployment Guide

## Prerequisites

- **Node.js** `>= 18.17.0` (tested on `v24.13.1`)
- **npm** `>= 9`
- A **Google Gemini API key** (from Google AI Studio) for live AI analysis

---

## 1. Environment Variables

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env` and set your real key:

```env
PORT=5000
HOST=127.0.0.1
GEMINI_API_KEY=your_real_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
GEMINI_TIMEOUT_MS=30000
GEMINI_MAX_RETRIES=1

# Optional PostgreSQL persistence for saved projects and versions in a browser workspace
DATABASE_URL=postgresql://username:password@host:5432/database
DATABASE_SSL=false
DATABASE_SSL_REJECT_UNAUTHORIZED=true

ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
MAX_REQUEST_TEXT_CHARS=20000
MAX_BODY_BYTES=100000
MAX_PERSISTENCE_BODY_BYTES=2000000
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=20
LOG_LEVEL=info
```

> **Security Rule:** Never place `GEMINI_API_KEY` inside `client/.env` or any `VITE_*` variable. Vite embeds `VITE_*` variables into the public browser bundle.

### Frontend (`client/.env`)
Copy `client/.env.example` to `client/.env` if running on a custom backend origin:

```env
VITE_API_BASE_URL=http://localhost:5000
```

During local Vite development, `/api/*` is also proxied automatically to `VITE_API_BASE_URL || http://localhost:5000`.

---

## 2. Local Development

### Terminal 1 — Backend API (`http://127.0.0.1:5000`)
```bash
cd server
npm install             # installs the PostgreSQL driver used when DATABASE_URL is configured
cp .env.example .env    # then add GEMINI_API_KEY and optional DATABASE_URL
npm run dev
```

Verify health:
```bash
curl http://127.0.0.1:5000/api/health
```

When `DATABASE_URL` is configured, the backend creates the idempotent workspace tables from `server/migrations/001_workspace_persistence.sql` during startup. Verify `persistenceConfigured` and `persistenceReady` in `/api/health`. If the database is not configured, `/api/projects` and related persistence routes return `503 PERSISTENCE_NOT_CONFIGURED`; analysis and local browser functionality still work.

### Terminal 2 — React Frontend (`http://localhost:5173`)
```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`, navigate to **Settings**, and click **Test Backend Connection** to confirm the server and Gemini key status.

---

## 3. Running Automated Tests & AI Quality Evaluation

```bash
# Client unit tests
cd client && npm test

# Client production build
cd client && npm run build

# Server unit, security, audit, persistence-route and HTTP endpoint tests
cd server && npm test

# 10-scenario AI evaluation harness (validates dataset offline; runs live when GEMINI_API_KEY is set)
cd server && npm run eval
```

---

## 4. Production Deployment

### Backend (Render / Railway / Fly.io / Cloud Run)
- **Root directory:** `server`
- **Build command:** `npm install`
- **Start command:** `npm start`
- Add the PostgreSQL database URL as `DATABASE_URL` to enable shared project persistence.
- **Required environment variables:**
  - `HOST=0.0.0.0`
  - `PORT` *(provided by hosting platform)*
  - `GEMINI_API_KEY`
  - `DATABASE_URL` *(managed PostgreSQL connection string)*
  - `DATABASE_SSL=true` *(when required by the database provider)*
  - `DATABASE_SSL_REJECT_UNAUTHORIZED=true` *(keep certificate verification enabled)*
  - `ALLOWED_ORIGINS=https://your-frontend-domain.vercel.app`

### Frontend (Vercel / Netlify / Cloudflare Pages)
- **Root directory:** `client`
- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Environment variable:**
  - `VITE_API_BASE_URL=https://your-backend-domain.onrender.com`

---

## 5. Troubleshooting

| Issue | Fix |
| --- | --- |
| `503 AI_NOT_CONFIGURED` | Copy `server/.env.example` to `server/.env`, set a real `GEMINI_API_KEY`, and restart `server`. |
| CORS blocked in browser | Add the exact frontend origin (no trailing slash) to `ALLOWED_ORIGINS` in `server/.env`. |
| `429 RATE_LIMITED` | Wait for `Retry-After` seconds or raise `RATE_LIMIT_MAX_REQUESTS` for testing. |
| `504 AI_TIMEOUT` | Increase `GEMINI_TIMEOUT_MS` in `server/.env` or retry with a shorter client brief. |
| `503 PERSISTENCE_NOT_CONFIGURED` | Set `DATABASE_URL`, install server dependencies with `npm install`, and restart the backend. |
| `persistenceReady: false` | Check PostgreSQL availability, credentials, network access and SSL settings. |

## 6. Workspace persistence and security note

The frontend sends a stable `X-Workspace-Id` stored in that browser's local storage. This allows server-side records to be grouped by browser workspace during the hackathon demo. It is **not** account authentication, proof of identity, or a secure authorization token. Different browsers/devices do not automatically share the same workspace. Before a production launch, add authenticated users, project ownership, authorization checks, encryption/retention policy, and audit access controls. Do not store sensitive client material in a publicly accessible workspace.
