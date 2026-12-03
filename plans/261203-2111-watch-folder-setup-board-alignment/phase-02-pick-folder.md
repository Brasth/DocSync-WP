---
phase: 2
title: "Step 1: pick the folder (board 2.6)"
status: pending
priority: P1
effort: "9-14h"
dependencies: [1]
---

# Phase 2: Pick the folder

## Goal

Build step 1 of the Watch a folder dialog.

## Files

- Create: `features/watch-folder/watch-folder-dialog.tsx`, `watch-folder-pick-step.tsx`, `use-watch-folder.ts`, `resources/css/components/journey-watch-folder.css`.
- Create: `src/Google/DriveFolderCounts.php`; modify `src/Rest/DocumentController.php` or the controller that owns `/drive/items` (confirm in Phase 1) to add `POST /drive/folders/counts`, and `tests/journey-3-contracts.php`.
- Modify: `shared/ui/admin-shell.tsx` (header "Watch a folder" button opens the dialog on every tab), `features/drive-browser/use-drive-browser.ts` (folder-only mode, if not present).

## Tasks

- [ ] Dialog header: title, one-sentence description, "Step 1 of 2".
- [ ] Location tabs (My Drive, Shared drives, Shared with me), folder search, breadcrumb path.
- [ ] Backend counts: `POST /drive/folders/counts` takes up to one page of folder IDs and returns, per folder, the direct Google Doc count and subfolder count, each capped at the per-folder limit and marked `capped` beyond it. Use the existing Drive client with bounded concurrency, the caller's own Google connection, the existing capability check, and a per-user transient of a few minutes. A failed count returns `null` for that folder, not an error for the page.
- [ ] Rows: radio select, folder name with its count line ("9 Docs · 2 subfolders", "Empty · drafts appear when Docs are added"), owner, modified. Rows render immediately; counts fill in when the batch returns, with a fixed-width placeholder so the layout does not shift. Already-watched folders are not selectable and link to their folder detail. Non-folder items are listed as not selectable with the board's hint.
- [ ] Selected-folder summary line reuses the row's count. Whether the count includes Docs inside subfolders follows what the board states per line; Phase 1 fixes the exact wording.
- [ ] Info line about Google Docs only and the per-folder cap, with the cap read from bootstrap data.
- [ ] Footer: Cancel and "Next: choose settings", disabled until a folder is selected.
- [ ] States: loading, empty folder, Google error with reconnect path, connect-first card for users without a connection.
- [ ] Lazy-load the dialog chunk so shell bundles stay flat.

## Acceptance

- Board 2.6 passes the pixel parity gate.
- Google calls per folder page are measured and recorded in `reports/performance.md`; a repeat browse within the cache window makes no count calls.
- Keyboard: arrow or tab through rows, Enter opens a folder, Space selects.
