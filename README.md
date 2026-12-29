# BriefReady 2.0

**Evidence-Grounded AI Requirement Discovery & Project Brief Platform**
Built for **CODE STORM · CodeWarriors India 2026**.

BriefReady turns vague, incomplete, or contradictory client requests into structured, traceable, actionable project briefs — clearly separating **Confirmed**, **Unclear**, and **Missing** requirements, verifying every quote verbatim against the original client message, detecting contradictions, flagging developer risks, and generating prioritized client clarification questions.

---

## Repository Structure

```text
├── client/                  # React 18 + Vite 6 + Tailwind CSS v4 workspace
│   ├── public/brand/         # CODE STORM wordmark, emblem, and export lockup
│   ├── src/components/      # RequestInput, AnalysisResults, RequirementCard, BriefEditor, etc.
│   ├── src/components/branding/ # Shared CODE STORM logo components
│   ├── src/features/        # 15 workspace views (Evidence Audit, Scope Intelligence, Readiness, Export...)
│   ├── src/services/        # api.js (strict contract validation), storageService.js (localStorage)
│   └── src/utils/           # briefFormatter.js, documentExporter.js (PDF/DOCX), scopeIntelligence.js
├── server/                  # Zero-dependency Node.js backend + Gemini AI engine
│   ├── src/                 # HTTP server, rate limiter, prompt builder, schema validator, evidence auditor
│   ├── scripts/             # 10-scenario live/offline AI evaluation harness
│   └── tests/               # Backend unit, security, audit, and HTTP endpoint tests
├── tests/dataset/           # 10-scenario benchmark dataset (clientRequests.json)
└── docs/                    # API_CONTRACT.md, ARCHITECTURE.md, DEPLOYMENT.md
```

---

## Key Capabilities

- **Atomic Requirement Extraction & Classification**: Breaks compound requests into `CONFIRMED`, `UNCLEAR`, and `MISSING` requirements with IDs, explanations, priority (`BLOCKER | HIGH | LATER`), confidence (`HIGH | MEDIUM | LOW`), and category tags.
- **Deterministic Evidence Verification (Anti-Hallucination)**: Verifies every AI-returned quote verbatim against `originalRequest` on the server and highlights it in the client's **Evidence Audit** view. Unverified `CONFIRMED` claims are automatically downgraded to `UNCLEAR`.
- **Contradiction Detection**: Flags logical conflicts between client statements alongside verbatim quotes and suggested clarification questions.
- **Do Not Assume & Developer Risks**: Protects teams from hidden scope assumptions and surfaces concrete delivery/architecture risks.
- **Before vs After Comparison**: Side-by-side comparison of raw client message vs structured brief.
- **Prioritized Client Clarification Pack**: One-click copyable client message with linked requirement context and discovery call notes.
- **Scope Intelligence & Developer Readiness**: Scope Change Radar, Readiness Gate, circular/missing dependency conflict checks, Decision Ledger, testability checks, acceptance criteria drafts, and requirement-to-test traceability.
- **Professional Exports**: Copy as Markdown, download formatted **PDF** (`jspdf`), or editable **DOCX** (`docx`) including optional local decision/AC appendices. Generated PDF/DOCX briefs carry the supplied CODE STORM wordmark + emblem lockup.
- **Production Reliability & Security**: Backend-only `GEMINI_API_KEY` sent via `x-goog-api-key` header, strict CORS allowlist, security headers, sliding-window IP rate limiting, body size limits, request timeouts with retry, and redacted logging.
- **PostgreSQL Workspace Persistence**: Optional PostgreSQL storage for projects, version snapshots and client-review drafts. The frontend mirrors saved project snapshots while retaining local-first fallback behaviour. Workspace IDs are anonymous browser namespaces, not authentication or secure cross-device team sharing.

---

## CODE STORM Branding

- `client/public/brand/code-storm-wordmark.png` is used wherever the team name is displayed visually (footer and About panel).
- `client/public/brand/code-storm-emblem.png` is used for the application sidebar mark and browser favicon.
- `client/public/brand/code-storm-brand-lockup.jpg` is the compact wordmark + emblem lockup used in generated PDF and DOCX briefs.
- Keep these assets in the repository when deploying. Do not rename them without updating `BrandAssets.jsx`, `index.html`, and `brandExportAssets.js`.

---

## Quick Start

### 1. Start the Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
# Edit server/.env and add GEMINI_API_KEY.
# Add DATABASE_URL if you want server-backed persistence for this browser workspace.
npm run dev
```

### 2. Start the Frontend (`client/`)
```bash
cd client
npm install
npm run dev
```

Visit **http://localhost:5173** and check **Settings → Test Backend Connection**.

---

## Testing & Verification

```bash
cd client && npm test && npm run build
cd server && npm test && npm run eval
```

---

## Documentation

- [API Contract (`docs/API_CONTRACT.md`)](docs/API_CONTRACT.md) — Exact `POST /api/analyze` & `GET /api/health` contract + teammate coordination notes
- [Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md) — AI pipeline, evidence auditor, and security design
- [Deployment (`docs/DEPLOYMENT.md`)](docs/DEPLOYMENT.md) — Environment variables, PostgreSQL setup, local development, cloud deployment, and troubleshooting
- [Backend Integration Handoff (`docs/BACKEND_INTEGRATION_HANDOFF.md`)](docs/BACKEND_INTEGRATION_HANDOFF.md) — Persistence endpoints, frontend sync, deployment checklist, and remaining limitations

## Hardening and PostgreSQL

- PostgreSQL setup and verification: [`DATABASE_SETUP.md`](./DATABASE_SETUP.md)
- Hardening handoff and current verification limits: [`HANDOFF_HARDENING.md`](./HANDOFF_HARDENING.md)
- Additional notes: [`docs/POSTGRES_AND_HARDENING.md`](./docs/POSTGRES_AND_HARDENING.md)
