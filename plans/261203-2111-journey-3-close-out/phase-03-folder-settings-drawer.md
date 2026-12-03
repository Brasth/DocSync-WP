---
phase: 3
title: "Folder settings drawer (board 3.8)"
status: done
priority: P2
effort: "5-8h"
dependencies: [1]
---

# Phase 3: Folder settings drawer

## Goal

Open folder settings from Folder detail as a right-side drawer that matches board 3.8.

## Context

- Board: `Folder-Settings.dc.html`. Sections in order: New Docs (Create drafts / Publish right away, fixed post type note, Include subfolders up to 3 levels), Output (WordPress Blocks / Elementor layout, Layout), Schedule (with next-check line), then Pause scanning and Stop watching, and a footer with "Applies from the next scan.", Cancel and Save changes.
- Existing form: `resources/js/admin/features/folder-watches/folder-watch-edit-form.tsx` already edits post status, schedule, output, layout and subfolders, and autosaves. `folder-watch-stop-dialog.tsx` and the pause/resume routes exist.
- Sections tagged Next (Organise new posts, Owner with Transfer) are left out, not rendered disabled.

## Files

- Create: `resources/js/admin/features/folder-watches/folder-watch-settings-drawer.tsx`.
- Modify: `folder-watch-edit-form.tsx` (section layout and labels per board; autosave unchanged), `folder-watch-detail-page.tsx` (Settings button opens the drawer), `resources/css/components/journey-folders.css`.
- Modify: `tests/journey-3-ui.test.ts`.

## Tasks

- [x] Build the drawer on Radix Dialog, anchored right, full height, with the title "Folder settings", the folder name and an "Open in Drive" link.
- [x] Keep autosave (owner decision, 2026-12-03). Each change saves through the existing update path with the existing busy lock and inline saved/error feedback. The footer shows "Applies from the next scan." and a single Close button; there is no Cancel or Save changes. Escape closes; nothing is discarded because nothing is pending.
- [x] Show the post type as fixed text with the board's note. Show "Next check" from the watch's existing next-scan time; omit the line when unknown.
- [x] Pause scanning calls the existing pause/resume route. Stop watching opens the existing stop dialog.
- [x] Non-owners see the drawer read-only with the existing owner note.
- [x] Keyboard: focus trap, focus returns to the Settings button, visible focus rings.
- [x] At 390px the drawer is full width and the footer stays reachable.

## Acceptance

- Drawer passes the Phase 2 pixel gate against board 3.8.
- A failed autosave restores the previous value and shows the error inline. The missing Cancel / Save changes footer is recorded as an approved difference in `parity-results.md`.
- No REST contract change.

## Verification

`node scripts/test-journey-3-ui.mjs`, `pnpm lint`, `pnpm typecheck`, `pnpm build` in the container.

## Outcome (2026-12-03)

Built. Board 3.8 passes the pixel gate with three approved differences (items 15, 16, 17 in `reports/parity-results.md`).

Differences from the plan above:

- `folder-watch-edit-form.tsx` was left alone. It is the inline settings row that board 3.7 draws, so reshaping it would have broken that board. The drawer has its own sections in `folder-watch-settings-drawer.tsx`.
- Styles are in a new file, `resources/css/components/journey-folder-settings-drawer.css`, not in `journey-folders.css`.
- Desktop has no Settings button on Folder detail, because no board draws one. Owner decision: "Manage Docs & settings" in the Folders list menu opens the folder with the drawer open (`&settings=1`). Phone keeps its Settings button, which now opens the drawer instead of the inline row.
- Stop watching closes the drawer and opens the existing confirmation, rather than stacking two dialogs.
- A failed save now puts the previous value back in both the drawer and the inline row.

Not checked: the drawer in a real WordPress admin (admin bar, WordPress form styles), and a true 390px render. Headless Chrome will not lay out narrower than 500px outside the fixed-width fixtures; at 500px the drawer is full width, single column, with the footer pinned.
