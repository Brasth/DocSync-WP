---
phase: 1
title: "Baseline and contracts"
status: pending
priority: P1
effort: "4-6h"
dependencies: []
---

# Phase 1: Baseline and contracts

## Goal

Archive the six boards and decide, field by field, what the design shows that the plugin can supply.

## Files

- Create: `reports/design-baseline/` (board sources and measurements), `reports/contracts.md`, `reports/field-availability.md`.

## Tasks

- [ ] Branch `feat/journey-5-activity` from `main` after Journey 3 merges.
- [ ] Save the six `.dc.html` sources with checksums. Record measurements: timeline row grid, time column width, pill colours, drawer width, section spacing.
- [ ] Read where events are written: `SourceRepository` (`META_SYNC_EVENTS`, `SYNC_EVENT_LIMIT`), `SyncService`, `SyncCron`, `SourceBatchService`. List every `status`, `step` and `errorCode` value emitted.
- [ ] Fill `field-availability.md` for each board element as available, derivable or absent: trigger (scheduled or manual, and by whom), Google response code, word and image counts, output and layout, lock state, next cron time, plugin/WP/PHP versions, linked-by.
- [ ] Write `contracts.md` with CURRENT and PROPOSED shapes for `GET /sync-log` (new `since`, `counts`, `guidance`, `runId`) and `DELETE /sync-log` (unchanged) plus the event-count read for the clear dialog.
- [ ] Decide how absent fields become available: add to event `context` at write time for new events only. Old events show the field as blank.

## Acceptance

- Every element on boards 5.1, 5.2 and 7.3 is classified.
- No proposed change removes or renames an existing field.
