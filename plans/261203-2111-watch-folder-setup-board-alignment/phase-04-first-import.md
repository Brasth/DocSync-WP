---
phase: 4
title: "First import page (board 2.8)"
status: pending
priority: P2
effort: "4-6h"
dependencies: [3]
---

# Phase 4: First import page

## Goal

Show drafts arriving after a watch is created, and the three end states.

## Files

- Create: `features/folder-watches/folder-watch-first-import.tsx`.
- Modify: `folder-watch-detail-page.tsx` (show the first-import view while the initial scan runs), `features/activation/folder-watch-poller.tsx` (reuse), `journey-folders.css`.

## Tasks

- [ ] Breadcrumb, title "Creating drafts from <folder>", the "You can leave this page" line, and an "<done> / <total>" counter.
- [ ] Per-Doc rows from inventory: Draft created with Open draft; Converting with the stored step text; Queued; failed with the safe reason and "What to do" linking to the Activity event.
- [ ] Settings summary line (post type, status, layout, schedule).
- [ ] End states: all created (Review drafts), some failed (Retry failed, using the existing items route), connection expired (Reconnect Google).
- [ ] Stop polling when the scan finishes or the page unmounts.
- [ ] Returning later shows the normal folder detail; the first-import view is not a separate route.

## Acceptance

- Board 2.8 passes the pixel parity gate.
- No new REST route.
