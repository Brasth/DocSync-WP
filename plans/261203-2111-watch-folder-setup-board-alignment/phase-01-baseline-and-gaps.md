---
phase: 1
title: "Baseline and gap list"
status: pending
priority: P1
effort: "3-5h"
dependencies: []
---

# Phase 1: Baseline and gap list

## Goal

Archive the five boards and list every difference from the shipped screens.

## Files

- Create: `reports/design-baseline/`, `reports/gap-analysis.md`.

## Tasks

- [ ] Branch `feat/watch-folder-setup-alignment` from `main` after Journey 3 merges.
- [ ] Save board sources with checksums and measurements.
- [ ] Read `folder-watch-confirm-panel.tsx`, `use-folder-watch-flow.ts`, `src/Rest/FolderWatchController.php` (create arguments) and `src/Sync/FolderWatchService.php`. Record: which create fields exist, whether initial excludes are accepted, the Docs-per-folder cap and subfolder depth, and how "already watched" can be detected for a folder row.
- [ ] Read the three setup result components and list copy, layout and state differences from 1.6 and 1.7 (queued, success, failed).
- [ ] Classify each board element as available, derivable or absent.

## Acceptance

- Every element on the five boards is classified, and any backend addition is written as CURRENT versus PROPOSED.
