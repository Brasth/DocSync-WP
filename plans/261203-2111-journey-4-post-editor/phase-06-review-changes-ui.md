---
phase: 6
title: "Review changes UI (board 4.3)"
status: pending
priority: P1
effort: "6-10h"
dependencies: [3, 4]
---

# Phase 6: Review changes UI

## Goal

Show WordPress now and after-sync side by side with changes highlighted, then sync on confirmation.

## Files

- Create: `features/post-sync/review-changes-dialog.tsx`, `review-changes-column.tsx`, `use-review-changes.ts`.
- Modify: `post-panel-edit-guard.tsx`, `features/sources/sources-content-table.tsx` (Changed rows get a Review link), `journey-post.css`.

## Tasks

- [ ] Large Radix dialog. Header: Doc link, post title and status, summary chips (changed, added, removed, title state).
- [ ] Legend and a "Show only changes" toggle.
- [ ] Two columns with aligned blocks: yellow for changed, green for added from the Doc, red for only-in-WordPress. Each highlight also has a text label, so colour is not the only signal.
- [ ] Images show a filename placeholder; new images note they will be added to the Media Library.
- [ ] Footer: the revision sentence, Cancel, "Open Doc to edit first", and primary "Looks right — sync now", which sends `reviewToken` and `force`.
- [ ] States: loading skeleton, too-large-to-preview, rate limited, stale token (prompt to review again), error with retry.
- [ ] Below 900px the columns stack with a WordPress / After sync switch.
- [ ] Lazy-load the dialog chunk.

## Acceptance

- Board 4.3 passes the pixel parity gate.
- Closing the dialog changes nothing. Syncing from it produces content equal to the right-hand column.
