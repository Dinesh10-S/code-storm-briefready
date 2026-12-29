# BriefReady 2.0 — Analysis Quality Fixes v2

## Why this patch exists

The latest portfolio request run showed duplicated contact-form questions and a generic audience gap being presented as mandatory missing scope.

## Changes

1. **Portfolio audience**
   - Generic `Target users`, `Intended audience`, or `Primary audience` missing requirements are removed for portfolio/personal website/brochure/landing-page requests.
   - Related audience-only questions are removed from the mandatory clarification pack.
   - This does not prevent the user from recording audience details manually in project discovery.

2. **Contact form email questions**
   - When both the email provider/handler and recipient mailbox are missing, a combined AI question is normalized into a provider-only question.
   - Recipient address is asked separately.
   - The questions are linked to their own requirement IDs.
   - The `whyItMatters` copy is rewritten so it does not continue to mention both decisions in one question.
   - A fallback provider question is generated if the AI does not supply one.

3. **Regression tests**
   - The portfolio sanitizer asserts generic audience gaps/questions are not treated as mandatory.
   - A contact-form regression test verifies separate provider and recipient questions, their IDs, explanations, and deduplication.

## Verification

Backend test suite: 42 passed, 0 failed.

No database schema or migration changes are included. Keep the existing PostgreSQL database and local `.env` configuration.

## Apply

Overlay the files from this archive onto the existing project, preserving `.env`, `.git`, `node_modules`, and local configuration. Restart the backend and run `npm test` before testing a new portfolio analysis.
