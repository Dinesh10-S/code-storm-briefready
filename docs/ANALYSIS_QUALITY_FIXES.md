# BriefReady 2.0 — Analysis Quality and Persistence UX Patch

Date: 29 December 2026

## Business application analysis fixes

- Split tentative language from vague quality language. `modern`, `fast`, and `easy to use` may keep a requirement in `UNCLEAR`, but the explanation now states that the quality was explicitly requested and lacks measurable/design criteria. It is no longer described as tentative or optional.
- An explicit request for a cost/completion-time estimate (for example, “Let me know cost and how soon you can finish”) is preserved as a confirmed request for an estimate when its supporting quote matches the original request. A concrete delivery date remains a separate missing decision.
- A vague delivery-time phrase such as “soon” is not treated as a committed date when it appears on a delivery-timeline requirement.
- Client questions containing internal post-processing notes are removed and replaced by client-facing fallback questions.
- Timeline questions are generated before fulfilment questions, preventing “Delivery timeline” from triggering an unrelated delivery/pickup question.
- Date questions attached to a combined estimate item are relinked to the missing timeline requirement when one exists.
- The analysis prompt explicitly prohibits inventing fulfilment options for a generic business application.

## Projects workspace persistence indicator

- The Projects page now shows a live state: Checking database, Synchronizing, PostgreSQL synced, Local backup active, Offline/local backup, or Sync needs attention.
- Startup reconciliation reports whether existing browser projects were synchronized to the PostgreSQL workspace.
- Active project edits and version checkpoints update the sync state after the server confirms or rejects the operation.
- Renaming a project that is not currently open now also triggers remote synchronization.
- Browser storage remains a recovery copy. The anonymous workspace ID is still not authentication or multi-user authorization.

## Verification

- Backend regression suite: 41/41 passed with `node --test`.
- AI quality dataset: all 10 test scenarios were found and validated structurally. No live Gemini API run was performed as part of this patch.
- Frontend production build/tests were not run in this execution environment because frontend dependencies were not present in the container and the npm offline cache was incomplete. Run the frontend test and build commands on the Windows development machine.

## Apply on Windows

1. Stop the running backend and frontend dev servers.
2. Extract this project archive over a backup copy of the current project. The archive excludes `.env`, `node_modules`, `.git`, and `dist`; retain your local environment files.
3. In `server/`, run `npm install`, then `npm test`, then `npm run dev`.
4. In `client/`, run `npm ci`, `npm test`, `npm run build`, and `npm run dev`.
5. Re-run the vague business-app example and verify the expected invariants:
   - No internal `[Downgraded ...]` text is shown in reasons/questions.
   - No delivery/pickup options question is generated for a generic business app.
   - The request for a cost estimate is not mislabeled as tentative.
   - The concrete delivery date remains an unresolved/missing decision.
   - The date question links to the missing timeline item.
6. Open Projects. When the backend health response indicates `persistenceReady: true`, the page should show PostgreSQL synchronization status. If it reports Local backup active or Sync needs attention, inspect `/api/health` and the backend logs.

The PostgreSQL schema was already migrated successfully in the user's local environment. These code changes do not require recreating the database or rerunning the migration unless the migration command explicitly reports pending schema changes.
