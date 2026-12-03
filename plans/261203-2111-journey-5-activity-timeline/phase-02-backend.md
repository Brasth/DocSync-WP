---
phase: 2
title: "Backend: filters, counts, guidance"
status: pending
priority: P1
effort: "6-9h"
dependencies: [1]
---

# Phase 2: Backend

## Goal

Give the timeline and drawer the data they need through additive changes to the sync-log route.

## Files

- Modify: `src/Rest/SyncLogController.php`, `src/Sync/SourceRepository.php` (event read helpers and extra `context` keys at write time), `src/Sync/SyncService.php` and `src/Cron/SyncCron.php` (pass trigger into the event context).
- Create: `src/Sync/SyncEventGuidance.php` (error code to title, cause, fix steps, primary action), `tests/journey-5-contracts.php`, `scripts/test-journey-5.mjs`.

## Tasks

- [ ] `GET /sync-log`: add `since` (`24h`, `7d`, `all`), validated against an allowlist.
- [ ] Add `counts` to the response for the chips: all, needs attention (errors), warnings, stalled. Counts respect the same permission filter as entries.
- [ ] Add `runId` to each entry, derived from `postId` and `syncStartedAt`.
- [ ] Add `guidance` to error and warning entries from `SyncEventGuidance`: `title`, `cause`, `steps[]`, `action` (`retry`, `reconnect`, `open_health`, `none`), `contentSafe` (boolean). Unknown codes get a generic safe entry.
- [ ] At event write time, add to `context` for new events: `trigger` (`scheduled`, `manual`, `folder`), `triggeredBy` (user ID, rendered as a display name only for permitted viewers), and counts already known to the sync run. Do not add Doc content or tokens.
- [ ] Add per-post event totals for the clear dialog (`GET /sync-log?summary=1` returning total, oldest timestamp and the top sources by event count).
- [ ] Add `accountEmail` to an entry's guidance context only when the viewer is the connection owner or has `manage_options`; omit the key otherwise. Never include it in copied technical details for other viewers.
- [ ] Keep `canUseAuthenticatedRest` and the existing per-post access filter on every new read.
- [ ] Tests: every emitted error code has guidance; `since` and counts honour permissions; old response keys are unchanged; `accountEmail` is present for owner and administrator and absent for another editor.

## Acceptance

- `node scripts/test-journey-5.mjs` passes its PHP contract checks.
- A request without the new parameters returns the same keys as before, plus optional new ones.

## Verification

`docker exec ... node scripts/test-journey-5.mjs`, `composer lint`.
