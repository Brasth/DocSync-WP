---
phase: 5
title: "Dialogs (boards 5.3-5.5)"
status: pending
priority: P2
effort: "4-6h"
dependencies: [1]
---

# Phase 5: Dialogs

## Goal

Make every destructive confirmation, the clear-log dialog and the feedback dialog match their boards.

## Context

Existing dialogs: detach (post box and Sources), `folder-watch-stop-dialog.tsx`, disconnect account, clear OAuth configuration (typed `clear`), `sync-log-manage-dialog.tsx`, `feedback-dialog.tsx`. Board 5.3 sets one pattern: a question title, one sentence, then explicit Kept and Removed lines.

## Files

- Create: `shared/ui/confirm-dialog.tsx` only if no shared confirm component exists (check `shared/ui/` first).
- Modify: the six dialog components above, `journey-activity.css` or the owning journey stylesheet for each.

## Tasks

- [ ] Detach: "Stop syncing "<title>"?", kept and removed lines per board.
- [ ] Stop watching: radio choice between keep syncing and detach, with the real member count. Behaviour is already implemented; align copy and layout only.
- [ ] Disconnect: name the account, state the real number of the user's Docs that pause, and that other editors keep syncing.
- [ ] Clear Google setup: real editor and Doc counts; typed `clear` stays.
- [ ] Clear activity log: All events or One source with a source picker showing event counts from the Phase 2 summary; the button states the number cleared.
- [ ] Feedback: type segmented control (Bug, Idea, Question), title counter, public warning, attached-versions line, success state with issue number, failure line that keeps the text, and the discard confirmation.
- [ ] Do not build the Transfer owner dialog (tagged Next).

## Acceptance

- Boards 5.3, 5.4 (first two dialogs) and 5.5 pass the pixel parity gate.
- Counts shown come from live data. Destructive buttons stay secondary until the dialog.

## Verification

Existing dialog tests plus new cases in `tests/journey-5-ui.test.ts`.
