---
phase: 5
title: "Sync settings dialog (board 4.7)"
status: pending
priority: P2
effort: "4-6h"
dependencies: [4]
---

# Phase 5: Sync settings dialog

## Goal

Move per-source sync settings into one dialog opened from the panel menu and the Sources row menu.

## Files

- Create: `features/post-sync/sync-settings-dialog.tsx`.
- Modify: `post-meta-box-app.tsx` (remove inline settings), `features/sources/source-row-menu.tsx` (wire "Sync settings…"), `features/doc-source-modal/output-type-choice.tsx` (reuse, do not copy), `journey-post.css`.

## Tasks

- [ ] Output: WordPress Blocks or Elementor layout, shown only when Elementor is active.
- [ ] Elementor layout: Feature Block, Hero Page, Keep old output, each with the small sketch from the board as inline SVG. Show the legacy notice text when the source has no preset.
- [ ] Schedule: Use folder or site schedule, Hourly, Twice daily, Daily, Weekly, Off; the effective-schedule sentence uses `effectiveInterval` and `nextSyncAt` from the source.
- [ ] Footer: "Nothing changes until the next sync.", Cancel, Save. One `PATCH /sources/{postId}` on save. Dirty-close confirmation.
- [ ] From Sources, the dialog lazy-loads so the Sources bundle size stays flat; measure before and after.
- [ ] Read-only for non-owners.

## Acceptance

- Board 4.7 passes the pixel parity gate.
- No REST change. Settings saved from either entry point are identical.
