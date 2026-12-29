# Round 3 Validation Report

## Audited

The Round 2 BriefReady React/Vite client and Node HTTP/Gemini server were audited. Existing evidence auditing, schema normalization, quote verification, duplicate cleanup, contradiction checks, and secure API behavior were retained.

## Implemented

- Deterministic evidence-quality scoring with documented factors.
- Unsupported technology and feature-inference detection.
- Tentative/subjective CONFIRMED downgrade rules.
- Material-gap detection for payments, fulfillment, auth, sensitive data, responsiveness, and timelines.
- Near-duplicate requirement detection including mobile/phone paraphrases.
- Requirement-linked fallback clarification questions.
- Reusable final quality gate with safe `422` failure support.
- Evidence-quality data returned to the frontend.
- 6 focused Round 3 backend regression areas.
- Stable requirement ID assignment for duplicate AI IDs.
- MISSING requirements now always clear attached evidence.
- Quality gate checks unsupported confirmed details and requirement mappings on deliverables.
- Material gap detection for target users, authentication roles, and measurable scale/reliability targets.
- Frontend handling for HTTP 422 quality-gate failures with safe server details.

## Bugs Found and Fixed

- The previous evidence audit could accept subjective CONFIRMED evidence only through quote matching.
- Vague or tentative language could remain CONFIRMED when its quote existed.
- Unsupported technical terms could remain CONFIRMED if quoted exactly from AI-generated content.
- Near-duplicate wording was not detected beyond normalized exact titles.
- Missing and unclear requirements did not always receive deterministic clarification mappings.
- There was no reusable post-audit quality gate.
- Duplicate AI requirement IDs could compete for the same stable identifier.
- MISSING requirements could retain matching evidence even though MISSING items must not carry client evidence.
- Deliverables and confirmed requirements could contain unknown or unsupported requirement mappings.
- Gap logic did not cover target users, role/permission decisions, or measurable reliability targets.

## Test Strategy

The backend uses Node's built-in test runner. Coverage includes exact and normalized evidence, fabricated evidence, unsupported inference, near duplicates, deterministic gaps, mapped questions, malformed quality data, and adversarial text.

Run:

```bash
cd server
npm test
npm run eval

cd ../client
npm test
npm run build
```

## Remaining Limitations

- Semantic duplicate detection is deterministic and conservative; it does not use embeddings or a general NLP model.
- Gap detection is rule-based and intentionally limited to prevent over-generation.
- Evidence quality is a transparent rule score, not a probabilistic model.
- Quality output depends on usable AI output, but all AI output is normalized and audited before acceptance.
