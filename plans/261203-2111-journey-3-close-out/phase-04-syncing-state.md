---
phase: 4
title: "Syncing state (board 3.9)"
status: done
priority: P2
effort: "6-10h"
dependencies: [1]
---

# Phase 4: Syncing state

## Goal

Make Sources match board 3.9: real progress detail on syncing rows, a Queued state, locked actions that say why, a Changed count, and result toasts.

## Context

- Board: `Sources-Syncing.dc.html`.
- Data already stored per source: `_docsync_wp_sync_progress`, `_docsync_wp_sync_step`, `_docsync_wp_sync_message`, `_docsync_wp_sync_started_at` (`src/Sync/SourceRepository.php`). Display status is computed in `src/Sync/SourceDisplayStatus.php`.
- Polling exists in `resources/js/admin/app/use-source-sync-progress.ts`. A toast stack exists for the post editor in `features/post-sync/sync-toast-stack.tsx`.

## Files

- Modify: `src/Sync/SourceDisplayStatus.php` (additive `queued` reason code and a `progressDetail` string built from the stored step and message), `src/Rest/SourceController.php`, `src/Rest/WorkspaceController.php` (additive `changed` count), `tests/journey-3-contracts.php`.
- Modify: `resources/js/admin/api/types.ts`, `features/sources/sources-content-table.tsx`, `source-health-summary.tsx`, `source-status.ts`, `source-row-menu.tsx`, `app/use-source-sync-progress.ts`, `css/components/journey-sources.css`.
- Move: `features/post-sync/sync-toast-stack.tsx` to `shared/ui/` so Sources and the post editor share it.

## Tasks

- [x] Syncing row: pill, percent, 4px progress bar and one detail line from `progressDetail`. Show nothing invented: no time estimate unless the backend supplies one.
- [x] Queued row: grey "Queued" pill text under the Syncing display state, with "Waiting for WordPress to start it, usually under a minute."
- [x] While a row syncs or is queued, disable Sync now and the mutating menu items, with the tooltip "Locked while this sync runs. It finishes on its own; no need to stay."
- [x] Changed row: "Doc edited <relative time>" plus a Sync link. The board's Review link is added by the Journey 4 plan.
- [x] Health summary: show Changed as the fourth count when there are no error rows and at least one changed row; otherwise keep Needs attention. Line reads "Next scheduled sync <time>" only when the schedule is known.
- [x] Toasts: on a row moving from syncing to synced or error, show a toast with the post title, a short result and View post. Large-document fallback shows the "syncs in parts" toast once. Respect reduced motion; announce through `@wordpress/a11y`.
- [x] Add fixtures for the 3.9 state to `scripts/build-journey-3-source-fixtures.mjs`.

## Acceptance

- Board 3.9 passes the Phase 2 pixel gate.
- Existing `healthy` and `synced` counts keep their meaning; `changed` is new and additive.
- Older clients ignore the new fields without error.

## Verification

`node scripts/test-journey-3.mjs`, `node scripts/test-journey-3-ui.mjs`, `composer lint`, `pnpm typecheck`, `pnpm build` in the container.

## Outcome (2026-12-03)

Built, with one owner decision that changes the acceptance line above.

Board 3.9 and board 3.1 draw the same syncing row differently, and 3.9 leaves out the filter bar and the health bar, so both boards cannot pass a whole-image comparison. Owner decision: syncing, queued and changed rows follow 3.9; the page chrome stays as 3.1. Board 3.9 is therefore checked by region, not by the whole image (see `reports/parity-results.md`).

Differences from the plan above:

- No `queued` reason code and no `progressDetail` field. The wire already carries `syncStep` (`queued`) and `syncMessage` (the step text the sync service writes), so the screen reads those. The only REST addition is `remoteModifiedTime` on a source, used for "Doc edited <time>".
- `WorkspaceController` is unchanged: the Changed count is already in `sourceSummary.byStatus.Changed`.
- The post editor toast stack was not moved. It has a different design from the board, so Sources has its own `source-toast-stack.tsx`.
- The health line keeps "Last scheduled sync … · next …" from board 3.1 instead of 3.9's shorter "Next scheduled sync …".
- The progress bar is 6px high as the board draws it, not 4px.
- The Sync now click no longer raises a page notice; the row turns to Queued instead.
- Toasts stay until dismissed, at most three, and never animate.

Not shown because the product does not have the data: the Doc page count, the time estimate, the "3 paragraphs and 1 image changed" summary, and the Review link (Journey 4).

Limits worth knowing:

- Only syncs started from this screen in this session are polled, so only those raise toasts. A row that was already syncing when the page loaded updates on the next refresh.
- The lock tooltip appears on hover and keyboard focus. Touch users get the same text from the locked menu items' title, which most phones do not show.
