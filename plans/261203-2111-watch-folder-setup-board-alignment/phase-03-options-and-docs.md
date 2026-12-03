---
phase: 3
title: "Step 2: settings and Docs (board 2.7)"
status: pending
priority: P1
effort: "6-9h"
dependencies: [2]
---

# Phase 3: Settings and Docs

## Goal

Build step 2: watch settings on the left, the Docs checklist on the right, then create the watch.

## Files

- Create: `features/watch-folder/watch-folder-options-step.tsx`, `watch-folder-doc-checklist.tsx`.
- Modify: `use-watch-folder.ts`, `src/Rest/FolderWatchController.php` and `src/Sync/FolderWatchService.php` only if Phase 1 found initial excludes are not accepted on create; `tests/journey-3-contracts.php`.

## Tasks

- [ ] Header: Watch "<folder>", path, Change folder, "Step 2 of 2".
- [ ] New Docs become: Drafts or Published posts. Post type select with "Can't be changed after you start."
- [ ] Output and Layout controls, reusing the option lists from `folder-watch-edit-form.tsx`.
- [ ] Schedule select including "Off — only when I click Scan". Include subfolders with the real depth limit.
- [ ] Docs checklist grouped by folder path, all ticked by default, with an "<n> of <m> selected" count. Unticked Docs are sent as initial excludes.
- [ ] Summary line: "Creates <n> post drafts now · then checks <schedule> for new Docs".
- [ ] Footer: Back and "Start watching". On success, close and go to the first-import page (Phase 4).
- [ ] Errors: creation failure keeps all choices; duplicate-watch response links to the existing watch.
- [ ] Do not render "Organise new posts".
- [ ] Remove `folder-watch-confirm-panel.tsx` and its modal wiring once Setup and Sources both open the new dialog.

## Acceptance

- Board 2.7 passes the pixel parity gate.
- A watch created with unticked Docs never imports them on the first scan.
