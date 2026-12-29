# Requirement Validation

## Classification Rules

- `CONFIRMED`: The requirement is directly supported by a quote that exists verbatim or by normalized whitespace in the original client request.
- `UNCLEAR`: The client mentioned the topic but the exact behavior, measure, provider, role, deadline, or decision is subjective or undecided.
- `MISSING`: A materially relevant implementation decision is absent. MISSING requirements never carry invented evidence.

A logically reasonable feature is not automatically CONFIRMED. For example, "React", "MongoDB", authentication, payments, or an admin dashboard remain unsupported unless the client explicitly says they are required.

## Evidence Rules

Every requirement includes:

- Stable ID
- Title
- Status
- Explanation/reason
- Evidence quote when applicable
- Verification result
- Evidence quality score

Evidence is exact-matched against `originalRequest`. A whitespace/quote-normalized match is also accepted. An unverified CONFIRMED claim is downgraded to UNCLEAR. Missing evidence and unverified MISSING evidence are cleared.

## Evidence Quality Score

The transparent 0-100 score is calculated as:

- Exact quote match: 50
- Normalized quote match: 40
- Semantic title/evidence overlap: 0-25
- Explicit, non-vague, non-tentative evidence: 15
- Complete evidence of at least two words and 12 characters: 10
- Unsupported inferred term: minus 20 per term

The score is explanatory, not an AI confidence score.

## Gap Detection

Gaps are added only for material decisions. Current deterministic checks cover:

- E-commerce payment method
- Delivery or pickup handling
- Administration access and authentication
- Sensitive-data authorization
- Subjective modern responsive experience
- Concrete delivery timeline
- Target audience when a website/app scope does not identify users
- Authentication roles and permissions when sign-in is required
- Measurable scale/reliability targets when those expectations are mentioned without numbers

Generic speculation is avoided, and MISSING gaps are excluded when an existing requirement already represents the decision.

## Identity and Conflict Checks

The auditor removes exact duplicate titles, remaps dangling IDs, detects near-duplicate wording, and warns about repeated evidence. It also checks authentication/payment conflicts and contradiction statements that are not present in the original request.

## Question Mapping

UNCLEAR and MISSING requirements receive concise clarification questions linked through `relatedRequirementIds`. AI questions are deduplicated and cleaned so dangling IDs cannot remain.

## Quality Gate

The final gate verifies:

- Confirmed requirements have matching evidence
- Every requirement has a status, title, reason, and unique ID
- Counts by status reconcile with the total
- Duplicate IDs and exact duplicates do not remain
- Questions and deliverables have valid structures
- Question links reference existing requirements
- Missing requirements contain no evidence
- Confirmed requirements contain no unsupported inferred technology or feature terms
- Deliverables with requirement links reference existing requirement IDs

For a failed gate, the API returns:

- HTTP 422
- Code `VALIDATION_QUALITY_GATE_FAILED`
- Safe validation error details
