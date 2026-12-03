---
phase: 3
title: "Folder settings drawer (board 3.8)"
status: pending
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

- [ ] Build the drawer on Radix Dialog, anchored right, full height, with the title "Folder settings", the folder name and an "Open in Drive" link.
- [ ] Keep autosave (owner decision, 2026-12-03). Each change saves through the existing update path with the existing busy lock and inline saved/error feedback. The footer shows "Applies from the next scan." and a single Close button; there is no Cancel or Save changes. Escape closes; nothing is discarded because nothing is pending.
- [ ] Show the post type as fixed text with the board's note. Show "Next check" from the watch's existing next-scan time; omit the line when unknown.
- [ ] Pause scanning calls the existing pause/resume route. Stop watching opens the existing stop dialog.
- [ ] Non-owners see the drawer read-only with the existing owner note.
- [ ] Keyboard: focus trap, focus returns to the Settings button, visible focus rings.
- [ ] At 390px the drawer is full width and the footer stays reachable.

## Acceptance

- Drawer passes the Phase 2 pixel gate against board 3.8.
- A failed autosave restores the previous value and shows the error inline. The missing Cancel / Save changes footer is recorded as an approved difference in `parity-results.md`.
- No REST contract change.

## Verification

`node scripts/test-journey-3-ui.mjs`, `pnpm lint`, `pnpm typecheck`, `pnpm build` in the container.
