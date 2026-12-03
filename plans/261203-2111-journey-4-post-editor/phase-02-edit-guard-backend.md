---
phase: 2
title: "Backend: edit guard"
status: pending
priority: P1
effort: "9-14h"
dependencies: [1]
---

# Phase 2: Backend edit guard

## Goal

Detect WordPress-side edits since the last sync and stop automatic overwrites until the user decides.

## Files

- Create: `src/Sync/LocalEditGuard.php` (hashing, detection, policy), `tests/journey-4-contracts.php`, `scripts/test-journey-4.mjs`.
- Modify: `src/Sync/SourceRepository.php` (two meta constants, payload fields), `src/Sync/SyncService.php` (record hash after write; honour guard and `force`), `src/Cron/SyncCron.php` and `src/Sync/SourceBatchService.php` (skip guarded posts), `src/Sync/SourceDisplayStatus.php` (reason code), `src/Rest/SourceController.php`, `uninstall.php` (new meta keys).

## Tasks

- [ ] Add `_docsync_wp_synced_content_hash` and `_docsync_wp_local_edit_policy`.
- [ ] After a successful sync, re-read the saved post and store the hash of `post_content`; for Elementor sources hash the Elementor data meta instead.
- [ ] `LocalEditGuard::detect( $post_id )` returns detected, modified time and last editor (from `_edit_last`). No stored hash returns not detected.
- [ ] Scheduled and bulk syncs skip a detected post with no policy: status Changed, reason `edited_in_wordpress`, one info event in the sync log, next run left scheduled.
- [ ] Manual sync on a detected post without `force` returns a 409 with the `localEdits` payload. With `force` it proceeds; WordPress keeps the previous version as a revision as it does today.
- [ ] Policy `keep_wordpress`: all syncs for the post are refused with a clear reason until the policy is cleared. Clearing requires the same capability as syncing.
- [ ] Detach and Change Doc clear the hash and the policy.
- [ ] Expose `localEdits` and `localEditPolicy` on source payloads to permitted viewers only.
- [ ] Tests: no-hash upgrade path, block and Elementor sources, save without content change is not an edit, cron skip, 409 and `force`, policy set and clear, permission checks.

## Acceptance

- `tests/journey-4-contracts.php` passes.
- A source that has not synced since the upgrade behaves exactly as before.

## Verification

`docker exec ... node scripts/test-journey-4.mjs`, `composer lint`, plus `test-journey-3.mjs` for status regressions.
