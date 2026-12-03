---
phase: 1
title: "Attention summary service"
status: pending
priority: P1
effort: "5-8h"
dependencies: []
---

# Phase 1: Attention summary service

## Goal

Compute, cache and invalidate one per-user summary that every surface reads.

## Files

- Create: `src/Admin/AttentionSummary.php`, `tests/journey-6-contracts.php`, `scripts/test-journey-6.mjs`.
- Modify: `src/Plugin.php` (wire the service), `src/Sync/SourceRepository.php` (fire one action when a source's sync status changes, if none exists), `uninstall.php`.

## Tasks

- [ ] Branch `feat/journey-6-wordpress-attention` from `main` after Journey 3 merges.
- [ ] `AttentionSummary::forUser( $user_id )` returns: `synced`, `needsAttention`, `newDrafts` (folder-created drafts in the last 7 days), `capped`, `cronStalled` with hours and waiting count (administrators only), `reconnectRequired` for the user's own connection, and up to three `items` (title, short reason from the shared guidance map when Journey 5 has merged, otherwise the stored safe reason; link; time).
- [ ] Reuse the permission-filtered summary in `SourceRepository` and `CronHeartbeat::snapshot()`. Do not write a second source scan.
- [ ] Cache in a per-user transient for five minutes. Delete the affected owner's transient on sync status change, source link or detach, and connection change.
- [ ] Return an empty summary, without scanning, for users who fail `RestPermissions` plugin-access checks.
- [ ] Tests: role isolation, cap marker, invalidation, stalled detection thresholds, empty state.

## Acceptance

- `tests/journey-6-contracts.php` passes.
- Cold and warm timings on a 500-source fixture are recorded in `reports/performance.md`.
