---
phase: 4
title: "Folders list and detail"
status: pending
priority: P1
effort: "10-16h"
dependencies: [3]
---

# Phase 4: Folders list and detail

## Goal

Make Folders (3.2) and Folder Detail (3.3) match the boards using the Phase 2 inventory, hierarchy and selected-ID actions, by modifying the existing folder-watch files.

## Context

- Existing: `features/folder-watches/{folder-watches-view,folder-watch-table,folder-watch-row-actions,folder-watch-detail-page,folder-watch-edit-form,folder-watch-inventory-panel,use-folder-watch-inventory,use-folder-watch-route,use-folder-watches,folder-watch-labels,folder-watch-format-time,folder-watch-update-helpers}.ts(x)`, `app/folders-app.tsx`, `api/folder-watch-api.ts`, CSS `folder-watches.css`, `folders-entry.css`. Do not recreate these.
- Current inventory is flat with a 50-document cap (`DriveFolderInventory`); the board needs hierarchy, paging and per-document status.

## Files

Existing, modify: all listed above, plus `api/types.ts`.
Proposed, create: `resources/css/components/journey-folders.css` (scoped), `features/folder-watches/folder-watch-selection-bar.tsx`, `features/folder-watches/folder-watch-hierarchy.tsx`, `features/folder-watches/folder-watch-stop-dialog.tsx`.

## Tasks

- [ ] Folders list: rows show watch name, schedule, next scan, and counts with separate units (watches vs documents). Paused is shown as Paused, never as failed.
- [ ] Row menu exactly: Manage Docs & settings, View posts, Open Drive, Pause, Stop. (Resume replaces Pause for a paused watch.)
- [ ] Stop: confirmation dialog (destructive). Options: keep members' own source sync (only the folder association is removed) or stop them updating (source link and schedule cleared). Copy states posts, media and revisions are preserved either way. Calls the Phase 2 stop endpoint.
- [ ] Folder detail: breadcrumbs, inline settings (existing edit form), hierarchy view plus flat view, per-document status pill, linked post link, last synced time.
- [ ] Inventory paging: load further pages on demand; show "Showing N of M" only when M is known; when incomplete show an honest "more available" state. No fabricated 1000+ counts.
- [ ] Selection: checkbox per loaded row; toolbar shows Retry, Sync, Exclude and Clear when a selection exists. Actions send explicit `selectedIds`. No select-all across unloaded rows. Selected loaded IDs may act while the wider inventory is incomplete.
- [ ] Bulk results: per-item outcomes inline (ok / skipped / failed) with a summary. No extra confirmation dialogs for Retry or Sync; only destructive actions confirm.
- [ ] Preserve folder-watch creation from Add Content, the activation poller, and the existing retry-failed/scan/pause/resume flows.

## Acceptance

- 3.2 and 3.3 captures match the baseline.
- A watch with more than 50 documents shows paging and no false totals.
- Selected Retry on 3 of 5 loaded IDs affects exactly those 3 and reports each outcome.

## Test cases

1. Menu items equal the five names above.
2. Stop with keep vs detach: content, media and revisions identical before and after; detach stops updates, keep preserves independent source sync (Phase 2 PHP test plus a UI test of the dialog).
3. Paused watch renders Paused, not Error.
4. Incomplete inventory: select-all control is absent or scoped to loaded rows with clear copy.
5. Partial failure of a batch leaves successful items applied and failed items retryable.
6. Keyboard and focus in the hierarchy, menu and selection bar.
7. Build, typecheck, lint pass in the container.

## Dependencies

Phase 3 complete (shared shell and tab behavior). Blocks Phase 5.

## Risks

- Hierarchy rendering with deep trees (MAX_DEPTH 3 today). Mitigation: virtualize only if measured necessary.
- Inventory join cost on large watches; reuse the Phase 2 bounded paging.

## Rollback

Revert the scoped commit; the old flat inventory panel returns. Do not remove Stop's detach option silently; if reverted, record it as a scope change.
