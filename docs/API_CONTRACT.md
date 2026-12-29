# BriefReady 2.0 — API Contract

> **Status:** Preserves full compatibility with `client/src/services/api.js` (`validateAnalysisResponse`).  
> **Coordination note (Mithranmoorthy / Team):** Core required fields remain **unchanged**. New intelligence fields (`contradictions`, `doNotAssume`, `developerRisks`, `meta`, and requirement-level `confidence`/`category`) are strictly **optional and additive** so existing frontend/backend integrations continue to work without breaking changes.

---

## Endpoints

### `GET /api/health`
Health and readiness probe. Never exposes secret values or API keys.

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "briefready-server",
  "version": "2.0.0",
  "provider": "gemini",
  "model": "gemini-3.5-flash-lite",
  "aiConfigured": true,
  "persistenceConfigured": true,
  "persistenceReady": true,
  "timestamp": "2026-12-27T04:30:00.000Z"
}
```

### `POST /api/analyze`
Analyzes a raw client request and returns a validated, evidence-grounded project brief.

**Request body:**
```json
{
  "requestText": "I need a modern website for my business with login, dashboard, payment, and some attractive features.",
  "projectType": "Website"
}
```
- `requestText` (`string`, **required**): 3 to 20,000 characters after trimming.
- `projectType` (`string`, *optional*): Context hint (e.g., `Website`, `E-commerce`, `Mobile application`). Does not break clients that send only `{ requestText }`.

**Response (`200 OK`):**
```json
{
  "originalRequest": "Exact unmodified trimmed client input",
  "summary": "Concise neutral summary of explicitly stated scope and key open uncertainties.",
  "requirements": [
    {
      "id": "R1",
      "title": "User authentication (login)",
      "status": "CONFIRMED",
      "evidence": "login",
      "reason": "Client explicitly requested a login capability, though auth method and roles are unspecified.",
      "priority": "BLOCKER",
      "confidence": "HIGH",
      "category": "Authentication",
      "verification": {
        "status": "VERIFIED",
        "matchType": "EXACT_SUBSTRING",
        "note": "Exact verbatim quote verified against originalRequest."
      },
      "dependencies": [],
      "blockedBy": ["R5"],
      "blocks": ["R2"]
    }
  ],
  "clientQuestions": [
    {
      "id": "Q1",
      "question": "Which payment provider would you like to integrate (e.g., Razorpay, Stripe, PayPal), and do you need refunds or subscriptions?",
      "relatedRequirementIds": ["R3"],
      "priority": "BLOCKER",
      "whyItMatters": "Payment provider choice determines compliance, transaction fees, backend webhooks, and onboarding timeline.",
      "reason": "Payment was requested without specifying gateway, currency, or payment flow.",
      "resolved": false
    }
  ],
  "deliverables": [
    {
      "id": "D1",
      "title": "Discovery clarification summary & approved project brief",
      "done": false
    }
  ],
  "assumptions": [
    "Do NOT assume whether social login, 2FA, or role-based access is required."
  ],
  "doNotAssume": [
    "Specific payment gateway (Stripe vs Razorpay) is not decided.",
    "Admin vs standard user roles are not confirmed."
  ],
  "contradictions": [
    {
      "id": "C1",
      "title": "Public access vs mandatory login",
      "description": "The client requested a publicly viewable website while also requiring login on all pages.",
      "conflictingStatements": [
        "make it a public website anyone can browse",
        "all pages must require login"
      ],
      "relatedRequirementIds": ["R1", "R2"],
      "clarificationQuestion": "Which pages should be visible to anonymous visitors, and which pages must require login?",
      "severity": "HIGH"
    }
  ],
  "developerRisks": [
    {
      "id": "RK1",
      "title": "Undefined dashboard metrics & data model",
      "detail": "Building a dashboard without confirming KPIs, data sources, and user roles risks costly rework.",
      "severity": "HIGH",
      "relatedRequirementIds": ["R2"]
    }
  ],
  "acceptanceCriteria": [
    "Client confirms target payment gateway before checkout implementation begins."
  ],
  "dependencies": [
    {
      "fromRequirementId": "R2",
      "relationType": "DEPENDS_ON",
      "toRequirementId": "R1",
      "reason": "Dashboard access depends on authentication setup."
    }
  ],
  "meta": {
    "schemaVersion": "2.0",
    "provider": "gemini",
    "model": "gemini-3.5-flash-lite",
    "analysisMode": "LIVE_AI",
    "analyzedAt": "2026-12-27T04:30:00.000Z",
    "evidenceAudit": {
      "totalRequirements": 6,
      "verifiedQuotes": 3,
      "unverifiedQuotes": 0,
      "missingEvidenceItems": 3
    },
    "warnings": []
  }
}
```

#
## Workspace persistence endpoints (Backend / API integration)

All endpoints below require the `X-Workspace-Id` request header. The frontend creates a stable anonymous workspace ID in browser local storage and sends it with each persistence request. It partitions demo data by browser workspace; **it is not authentication, user identity, or an access-control boundary**. Different browser profiles/devices get different IDs by default, so this is not multi-user team collaboration. Do not use this mechanism as a production security model.

The PostgreSQL repository is enabled when the backend has `DATABASE_URL` configured. Without it, these routes return `503 PERSISTENCE_NOT_CONFIGURED`; local browser storage and the AI analysis endpoint remain usable.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/projects` | List projects in the current workspace |
| `POST` | `/api/projects` | Create a project |
| `GET` | `/api/projects/:projectId` | Retrieve one project |
| `PATCH` | `/api/projects/:projectId` | Update selected project fields |
| `PUT` | `/api/projects/:projectId` | Upsert a complete project snapshot (used by the frontend sync adapter) |
| `DELETE` | `/api/projects/:projectId` | Delete a project and its dependent server records |
| `GET` | `/api/projects/:projectId/versions` | List version snapshots |
| `POST` | `/api/projects/:projectId/versions` | Create a version checkpoint |
| `POST` | `/api/projects/:projectId/versions/:versionId/restore` | Restore a snapshot into the current project |
| `POST` | `/api/reviews` | Create a client review draft |
| `PATCH` | `/api/reviews/:reviewId/decision` | Record a decision for a requirement in a review |
| `POST` | `/api/questions/:questionId/answer` | Save a client's answer to a clarification question |
| `POST` | `/api/projects/:projectId/decisions` | Record a requirement decision in the project's decision ledger |
| `GET` | `/api/projects/:projectId/activity` | List project activity events (`limit` up to 200) |
| `POST` | `/api/projects/:projectId/activity` | Append a project activity event |

### Project payload

`POST`, `PATCH`, and `PUT` use the same project fields. `POST` and `PUT` require `name`; fields not supplied by `PATCH` remain unchanged.

```json
{
  "id": "proj_example",
  "name": "Bakery website",
  "projectType": "Website",
  "requestText": "Build a bakery website with pickup orders.",
  "analysis": { "summary": "Structured scope", "requirements": [] },
  "localDrafts": { "reviewDecisions": {}, "decisionLedger": {} }
}
```

Success responses are wrapped as `{ "project": ... }`, `{ "projects": [...] }`, `{ "versions": [...] }`, `{ "version": ... }`, `{ "review": ... }`, `{ "answer": ... }`, or `{ "events": [...] }` according to the endpoint. Project timestamps are ISO 8601 strings. Server-side version snapshots preserve the analysis, project type, request text, project name, and local draft state.

### Review decision payload

```json
{
  "requirementId": "R1",
  "decision": "ACCEPTED",
  "note": "Client approved this scope item."
}
```

Allowed review decisions are `ACCEPTED`, `REJECTED`, and `UNRESOLVED`. Requirement decisions in the Decision Ledger remain extensible strings because the frontend includes product-specific values such as `CONFIRMED_IN_CALL` and `DEFERRED_PHASE_2`.

### Clarification answer payload

```json
{
  "projectId": "proj_example",
  "answer": "Use pickup only.",
  "status": "ANSWERED"
}
```

### Persistence errors

| HTTP Status | `code` | Meaning |
| --- | --- | --- |
| `400` | `WORKSPACE_ID_REQUIRED` / `VALIDATION_ERROR` | Missing workspace ID or invalid payload |
| `404` | `NOT_FOUND` | Project, version, or review not found in this workspace |
| `503` | `PERSISTENCE_NOT_CONFIGURED` | `DATABASE_URL` is not configured |

## Error Responses

All error responses return JSON with `{ error: string, code: string }`:

| HTTP Status | `code` | Meaning |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Missing, empty, invalid JSON, or overly short/long `requestText` |
| `404` | `NOT_FOUND` | Unknown endpoint |
| `405` | `METHOD_NOT_ALLOWED` | Wrong HTTP method |
| `413` | `PAYLOAD_TOO_LARGE` | Body exceeds maximum byte limit |
| `429` | `RATE_LIMITED` | Too many requests from client IP within the rate-limit window |
| `422` | `VALIDATION_QUALITY_GATE_FAILED` | Deterministic evidence or final quality validation rejected the AI result; safe details are returned |
| `502` | `AI_PROVIDER_ERROR` | Upstream Gemini API error or invalid response |
| `503` | `AI_NOT_CONFIGURED` | `GEMINI_API_KEY` is missing on the server |
| `504` | `AI_TIMEOUT` | Upstream Gemini API request timed out |
| `500` | `INTERNAL_ERROR` | Unexpected server failure (details redacted in response) |

---

## Core Field Compatibility Table

| Field | Required? | Status | Notes |
| --- | --- | --- | --- |
| `originalRequest` | Yes | Existing | Always overwritten server-side with exact trimmed input |
| `summary` | Yes | Existing | Neutral, assumption-free scope summary |
| `requirements[]` | Yes | Existing | Each has `id`, `title`, `status`, `evidence`, `reason` |
| `requirements[].status` | Yes | Existing | Strictly `CONFIRMED` \| `UNCLEAR` \| `MISSING` |
| `requirements[].priority` | Optional | Existing | `BLOCKER` \| `HIGH` \| `LATER` |
| `requirements[].confidence` | Optional | **Additive** | `HIGH` \| `MEDIUM` \| `LOW` |
| `requirements[].category` | Optional | **Additive** | Short domain label (e.g., `Authentication`, `Payments`) |
| `requirements[].verification` | Optional | Existing | Server-computed verbatim quote audit result |
| `requirements[].dependencies` / `blockedBy` / `blocks` | Optional | Existing | Requirement IDs referencing valid extracted requirements |
| `clientQuestions[]` | Yes | Existing | `id`, `question`, `relatedRequirementIds`, optional `whyItMatters`, `reason`, `priority`, `resolved` |
| `deliverables[]` | Yes | Existing | `id`, `title`, `done` (`false` initially) |
| `assumptions[]` | Optional | Existing | Explicit caution list of things that must NOT be assumed |
| `doNotAssume[]` | Optional | **Additive** | Developer-focused "do not assume" guardrails |
| `contradictions[]` | Optional | **Additive** | Detected conflicts between client statements |
| `developerRisks[]` | Optional | **Additive** | Technical/delivery risks tied to requirements |
| `acceptanceCriteria[]` | Optional | Existing | Clarified readiness criteria |
| `dependencies[]` | Optional | Existing | Directed requirement links |
| `meta` | Optional | **Additive** | Provider/model/mode/audit metadata (zero secrets) |
