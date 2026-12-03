---
phase: 3
title: "Timeline (board 5.1)"
status: pending
priority: P1
effort: "7-10h"
dependencies: [2]
---

# Phase 3: Timeline

## Goal

Replace the log table with the event timeline from board 5.1.

## Context

Board layout: chips (All, Needs attention, Warnings, Stalled), Source select, Period select, Live auto-refresh switch, "Clear logs…". Each event row: time and relative time, level pill, post title, Doc title with step code, one-line message, one-line fix, and inline actions (Retry sync, Details, Set up cron). Success rows are one line with run facts. "Show older events" pages.

## Files

- Create: `features/sync-logs/activity-timeline.tsx`, `activity-event-row.tsx`, `activity-filter-bar.tsx`, `use-activity.ts`, `resources/css/components/journey-activity.css`.
- Modify: `features/sync-logs/sync-logs-view.tsx` (becomes a thin shell under 200 lines), `resources/js/admin/api/types.ts`, `resources/css/logs-entry.css`.
- Delete after cut-over: `sync-log-events-table.tsx`, `sync-log-summary-strip.tsx`, `sync-log-filter-options.ts`, and `sync-logs.css` if unused.

## Tasks

- [ ] Move data loading, URL state and auto-refresh out of `sync-logs-view.tsx` into `use-activity.ts`. Keep existing URL parameters working and add `period` and `event`.
- [ ] Build the filter bar with the shared chip and select styles from `journey-sources.css`; do not duplicate them.
- [ ] Build the event row from `guidance`. Error rows get the red rail; warnings amber; success rows are compact.
- [ ] Retry sync calls the existing `POST /sources/{postId}/sync`, locks while running and updates the row in place. Hide it for viewers without edit rights on the post.
- [ ] "Set up cron" links to Settings › Sync health for administrators only.
- [ ] Live switch keeps the existing accessible switch behaviour and reduced-motion indicator.
- [ ] Empty states: no events, filtered empty, loading skeleton.
- [ ] Deep links: the Sources error banner "Details" and the row activity icon open Activity with `post_id` and `event` set.

## Acceptance

- Board 5.1 passes the pixel parity gate.
- Keyboard order follows the visual order; row actions are reachable without hover.

## Verification

`node scripts/test-journey-5.mjs` (UI part), `pnpm lint`, `pnpm typecheck`, `pnpm build`.
