---
phase: 1
title: "Baseline and contracts"
status: pending
priority: P1
effort: "5-7h"
dependencies: []
---

# Phase 1: Baseline and contracts

## Goal

Archive the six boards and write the REST and meta contracts. Review changes is approved for v1 (owner decision, 2026-12-03).

## Files

- Create: `reports/design-baseline/`, `reports/contracts.md`, `reports/review-gate.md`.

## Tasks

- [ ] Branch `feat/journey-4-post-editor` from `main` after Journey 3 merges.
- [ ] Save board sources with checksums and measurements (panel width, pill colours, guard card, diff highlight colours, list column widths).
- [ ] Read the full sync write path: `src/Sync/SyncService.php`, `HtmlToBlockContentConverter.php`, `Layout/LayoutConversionService.php`, `Elementor/PostUpdater.php`, `MediaAssetImporter.php`. Record where content is written and where media is sideloaded.
- [ ] Write `contracts.md`:
  - Source payload additions: `localEdits { detected, modifiedAt, modifiedBy }`, `localEditPolicy` (`''` or `keep_wordpress`), reason code `edited_in_wordpress`.
  - `POST /sources/{postId}/sync` gains optional `force`.
  - `PATCH /sources/{postId}` accepts `localEditPolicy`.
  - `POST /sources/{postId}/review` response shape (Phase 3).
  - `GET /sources/{postId}/content` (exists) reused for "Load synced content".
- [ ] Write `review-gate.md`: the roadmap's preview conditions and how Phase 3 meets each (non-mutating, shared conversion path, rate limit, capability checks, timeout, no content retention), plus the cost of one extra export per review.

## Acceptance

- Contracts are additive. Each roadmap preview condition maps to a Phase 3 task and test.
