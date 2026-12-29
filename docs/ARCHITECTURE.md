# BriefReady 2.0 — Architecture & AI Pipeline

## High-Level Flow

```mermaid
flowchart LR
  UI["React Client (Vite)"] -->|"POST /api/analyze"| API["Node HTTP Server (server/src/server.js)"]
  API --> RL["Rate Limiter & Security Headers"]
  RL --> VAL["Input Validator"]
  VAL --> PROMPT["Structured Prompt Builder"]
  PROMPT --> GEMINI["Gemini REST API (x-goog-api-key header)"]
  GEMINI --> PARSE["Safe JSON Parser"]
  PARSE --> NORM["Strict Schema Normalizer & Guardrails"]
  NORM --> AUDIT["Deterministic Evidence & Integrity Auditor"]
  AUDIT --> UI
  UI -->|"X-Workspace-Id / project APIs"| PAPI["Workspace Persistence API"]
  PAPI --> PG[("PostgreSQL")]
```

## Key Design Principles

1. **Zero Secret Exposure**: `GEMINI_API_KEY` lives strictly on the backend environment and is sent via the `x-goog-api-key` HTTP header (never in query strings, logs, or frontend bundles).
2. **Evidence Grounding (Anti-Hallucination Layer)**: After Gemini returns structured JSON, `evidenceAuditor.js` deterministically checks every requirement's `evidence` string against `originalRequest` (case-insensitive exact substring match, then whitespace-normalized match). If a `CONFIRMED` requirement has a fabricated or missing quote:
   - It is **never silently trusted**.
   - `verification.status` is flagged as `UNVERIFIED`.
   - Its `confidence` is downgraded to `LOW`, and a warning is recorded in `meta.warnings`.
   - `CONFIRMED` requirements with zero evidence are downgraded to `UNCLEAR` so assumptions can never masquerade as confirmed scope.
3. **Atomic Extraction & Deduplication**: Normalized IDs (`R1..Rn`, `Q1..Qn`, `D1..Dn`, `C1..Cn`, `RK1..RKn`), duplicate-title suppression, and dangling-reference cleanup for `relatedRequirementIds` and `dependencies`.
4. **Contradiction Detection**: Prompt explicitly instructs the model to identify conflicting client statements without silently picking a side, returning `conflictingStatements`, `relatedRequirementIds`, and a targeted `clarificationQuestion`.
5. **Deterministic Validation & Retry**:
   - Requests to Gemini use `responseMimeType: "application/json"` and an explicit `responseSchema`.
   - Transient network/429/5xx failures retry once with exponential backoff before returning a clean `502`/`504`.
   - Request timeouts use `AbortController`.
6. **Modular Persistence**: The analysis API remains dependency-light; browser-workspace persistence uses PostgreSQL through the `pg` driver. Schema creation is idempotent and runs during backend startup when `DATABASE_URL` is present. Without a database, persistence routes return a clear `503` and the browser's local storage remains available.
7. **Workspace Isolation Caveat**: `X-Workspace-Id` is an anonymous browser namespace for the hackathon prototype. It is not authentication or a security boundary. A production multi-user release must add authentication, ownership checks, and authorization before storing client-confidential material.
8. **Redacted Structured Logging**: Logs request ID, HTTP method/path, status, duration, input length, and error code — **never** logging raw client text or API keys.

## Round 3 Validation Pipeline

After Gemini output is normalized and evidence is audited, the server runs a deterministic validation quality gate:

1. Requirement normalization and status validation.
2. Exact/normalized quote verification against `originalRequest`.
3. Unsupported-inference detection for technologies and features absent from the source.
4. Evidence-quality scoring (0-100):
   - 50 points for an exact quote match, 40 for normalized whitespace match.
   - Up to 25 points for title/evidence semantic overlap.
   - 15 points for explicit, non-tentative language.
   - 10 points for a complete two-token or longer evidence quote.
   - 20 points deducted per unsupported inferred term.
5. Near-duplicate and conflicting-requirement detection.
6. Material implementation-gap detection.
7. Requirement-linked clarification-question generation.
8. Final consistency, count, ID, status, evidence, question, and deliverable checks.

The quality gate is exposed in `meta.evidenceAudit.qualityGate`. It blocks acceptance with `422 VALIDATION_QUALITY_GATE_FAILED` if structural validation errors remain after deterministic repair. Repairable items such as unverified `CONFIRMED` claims are downgraded to `UNCLEAR` or `MISSING` rather than silently accepted.

## Teammate Dependency Note

- The repository originally contained only `client/` and empty `server/`, `docs/`, and `tests/` directories.
- `server/` implements the exact `POST /api/analyze` contract expected by `client/src/services/api.js` so the app runs end-to-end immediately once `GEMINI_API_KEY` is provided in `server/.env`.
- The shared API and PostgreSQL persistence routes are documented in `docs/API_CONTRACT.md`. The frontend's `persistenceApi.js` module provides the workspace header and typed endpoint wrappers; `persistenceSync.js` mirrors saved project snapshots while preserving local-first/offline use.
