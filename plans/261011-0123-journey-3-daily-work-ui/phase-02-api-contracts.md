---
phase: 2
title: "Backend and API support"
status: pending
priority: P1
effort: "8-12h"
dependencies: [1]
---

# Phase 2: Backend and API support

## Goal

Implement the missing additive PHP/REST support the boards need, keeping every existing response field and route compatible. This phase writes product code (future work, not part of this planning job).

## Context (verified in source)

- REST namespace `brasth-document-sync-for-google-docs/v1` (`src/Rest/RestServiceProvider.php`). All Sources/Folders/Content/Workspace routes use `RestPermissions::canUseAuthenticatedRest` (login + nonce + WP-capability check).
- `/sources` returns permission-filtered linked sources, not "active-owned" ones. `/content` is the mixed listing. Details in [contracts.md](./reports/contracts.md).
- `GET /oauth/google/account` returns `connected`, `googleAccountEmail` (the wire field; not `email`), `scope`, `connectedAt`, `expiresAt`, `hasRequiredScope`, `requiredScope`, `hasDriveFileScope`, `driveFileScope`; when not connected only `connected`, `hasRequiredScope`, `requiredScope`, `hasDriveFileScope`, `driveFileScope`. `expiresAt` is the access-token expiry, not a revocation time.
- `DriveFolderInventory::listDocuments` returns a flat `documents` list with `folderId`, `driveId`, `overflow`, `includeSubfolders`, `scannedFolderCount`; capped by `MAX_DOCUMENTS = 50`, `MAX_DEPTH = 3`.
- `FolderWatchService::delete` removes the watch and keeps linked posts; there is no member-detach option and no selected-ID retry/sync/exclude. Member posts carry `_docsync_wp_folder_watch_id` plus Google source link meta and a per-owner schedule (`SourceRepository::META_FOLDER_WATCH_ID`, `META_OWNER_USER_ID`; `SourceRepository::listPostIdsForFolderWatch`).

## Files

Existing, modify:
- `src/Rest/SourceController.php`, `src/Rest/ContentController.php`, `src/Rest/WorkspaceController.php`, `src/Rest/FolderWatchController.php`, `src/Rest/OAuthController.php`, `src/Rest/RestServiceProvider.php`
- `src/Sync/FolderWatchService.php`, `FolderWatchRepository.php`, `FolderWatchRunner.php`, `FolderWatchReconciler.php`, `SourceRepository.php`, `SourceBatchService.php`, `SourceScheduleResolver.php`
- `src/Google/DriveFolderInventory.php`, `src/Auth/GoogleConnectionDirectory.php` (read; modify only if needed)
- `resources/js/admin/api/types.ts`, `folder-watch-api.ts`, `sources-api.ts`, `workspace-api.ts`, `journey-types.ts`

Proposed, create (only if a file would exceed ~200 lines): `src/Sync/FolderWatchInventoryService.php` (per-document status join), `src/Sync/FolderWatchSelectedActions.php` (selected-ID outcomes), `scripts/test-journey-3.mjs` plus `tests/journey-3-*.php` / `.test.ts`.

## Tasks

- [ ] Add an optional `scope` filter to `/content` and `/sources`: `mine` (WP post access AND Google ownership) versus `accessible` (the Everyone's view: WP-permitted items owned by others, read-only in the UI). The default listing without `scope` is unchanged. Keep the content-type filter and all existing params.
- [ ] Return safe `reasonCode` strings per row, separate from the seven UI statuses. Define the set from existing failure sources; do not invent `active`/`healthy`/`reconnect` enum values.
- [ ] Workspace summary: keep the existing `healthy` field as is; add a new exact `synced` count alongside it plus cap markers and per-status counts where derivable. Do not rename or repurpose `healthy`.
- [ ] Account: keep current fields (including `googleAccountEmail`); add only fields backed by stored data. Missing metadata stays absent/null so the UI shows "unknown". No manufactured timestamps; a valid refresh token is not "paused".
- [ ] Owner-scoped reconnect: only the affected owner's sources show reconnect/paused. Prove catch-up behavior in a test before the UI claims it.
- [ ] Folder inventory: add bounded paging and a hierarchy (folder nodes with parent ids) plus per-document `status`, linked post id/link, `lastSyncedAt`, and `reasonCode`. Keep `overflow`/`scannedFolderCount` semantics and add an explicit `complete` flag.
- [ ] Selected-ID actions on a watch: retry, sync, exclude with `selectedIds` and per-item outcomes (`ok`, `skipped`, `failed`, `forbidden`, `notFound`). The new routes enforce that the caller owns the watch. Legacy routes (`/folders/{id}/retry`, `/sources/{postId}` with `transferOwnership`, etc.) stay compatible; do not globally refuse mutations on others' items where an old API permits them with explicit consent. Explicit loaded IDs may act even when the broader inventory is incomplete. No select-all over unloaded rows.
- [ ] Stop with member option. `detach` (stop updating): for member posts, clear the Google source link and the source sync schedule (unschedule per-owner sync) as well as `_docsync_wp_folder_watch_id`, so they stop updating from Google. `keep`: remove only the folder association and preserve each post's independent source sync. Posts, media and revisions are never deleted in either mode. Implement via `SourceRepository::listPostIdsForFolderWatch` and the existing source unschedule path (inspect `SyncCron` first).
- [ ] Inspect existing exclusion storage (`excludedFileIds` on the watch record) before deciding any schema change; extend it only if inspection shows it cannot serve per-item exclusion.
- [ ] Counts units: watches versus documents reported separately; paused is not failed.
- [ ] Typed TS mirrors in `types.ts` and API helpers.

## Acceptance

- Every route in [contracts.md](./reports/contracts.md) marked PROPOSED exists, is permission-checked, and returns the documented shape.
- Old clients: all CURRENT fields unchanged (spot-check by diffing a pre/post `/sources`, `/content`, `/folders` JSON).
- No raw exception text or token appears in any response.

## Test cases (`scripts/test-journey-3.mjs`, created in this phase)

1. A role without WP edit access receives REST 403 on every new/changed route.
2. Missing or invalid REST nonce is rejected on every mutating route.
3. Owner transfer happens only with `transferOwnership: true`; a one-time import never gains a sync schedule.
4. No sync is triggered by listing, filtering, or account reads.
5. Batch/selected actions return per-item partial results with correct counts; a repeated request is idempotent.
6. Reconnect pauses only the affected owner's sources; other owners are unchanged.
7. `scope=accessible` never returns items the user cannot read; mutating calls on them are refused except for the legacy explicit `transferOwnership: true` route which remains available with consent.
8. Inventory with more than 50 documents sets `complete=false` and does not fabricate totals.
9. Stop with `detach` clears source link + schedule so posts stop updating; Stop with `keep` removes only the folder association and independent source sync continues. Both preserve content, media and revisions (compared before and after).
10. Legacy `transferOwnership: true` route still works; new selected-watch routes reject a non-owner.
11. Retained one-time/content listings still return as before.

## Dependencies

Phase 1 complete. Blocks Phases 3-7.

## Risks

- Per-document status needs a join of watch records and post meta; large sites may be slow. Mitigation: bounded pages and indexed meta lookups; measure before shipping.
- Exclusion storage may be per-watch only. Mitigation: inspect first, extend additively.
- Permission changes are high risk: an independent provider review is planned in Phase 7 (future; not yet performed).

## Rollback

Revert the scoped commit. All additions are optional params or new keys, so old clients keep working; no data migration. Do not drop selected-action or stop semantics silently: if deferred, record it as a scope change in plan.md.
