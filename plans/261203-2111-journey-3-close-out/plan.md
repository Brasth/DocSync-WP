---
title: "Journey 3 close-out: commit, pixel parity, boards 3.8 and 3.9"
description: "Land the uncommitted Journey 3 work on a feature branch, meet the pixel parity gate, and add the folder settings drawer and syncing state."
status: pending
priority: P1
effort: "26-42h (estimate)"
branch: feat/journey-3-daily-work-ui
tags: [frontend, backend, docs, feature]
blockedBy: []
blocks: [261203-2111-journey-5-activity-timeline, 261203-2111-journey-4-post-editor, 261203-2111-journey-6-wordpress-attention, 261203-2111-watch-folder-setup-board-alignment]
created: 2026-12-03
---

# Journey 3 close-out

## Outcome

Journey 3 (Sources, Folders, account; boards 3.1-3.7, 7.1, 7.2) is committed on `feat/journey-3-daily-work-ui` and merged by PR. Boards 3.8 (Folder settings drawer) and 3.9 (syncing state), added to the design after the original plan, are implemented. `docs/design-guidelines.md` matches the canvas radius rules.

This plan continues [261011-0123-journey-3-daily-work-ui](../261011-0123-journey-3-daily-work-ui/plan.md). That plan stays as the historical record; its frozen decisions remain in force. Its zero-unapproved-difference pixel gate also stays in force (Phase 2).

## Design source

Canvas: https://claude.ai/code/artifact/9207332e-2948-47dc-ae79-831f5f055619 (version `1796306942-08ab`, 43 boards). New boards for this plan: `Folder-Settings.dc.html` (3.8), `Sources-Syncing.dc.html` (3.9).

Canvas rules that apply to every board: white header with 1px border and teal underline on the active tab; solid colours; 4px controls, 6px cards, 2px bars; one heading per card; status pills always carry a dot; row statuses are exactly Synced, Syncing, Changed, Error, Linked, Paused, Excluded.

## Constraints

- Work on a feature branch. `main` currently holds 67 uncommitted paths.
- REST and PHP changes are additive. Admin slug and REST namespace stay unchanged.
- Use existing components (`AdminButton`, Radix Dialog) and the scoped files `journey-sources.css` and `journey-folders.css`.
- Sections tagged Next on board 3.8 (Organise new posts, Owner transfer) are not built.
- Run checks inside the dev container (host `node_modules` are Linux builds).

## Non-goals

Activity, post editor, Dashboard surfaces and the watch-folder dialog. Each has its own plan.

## Phases

| # | Phase | Effort (estimate) | Status |
|---|-------|--------|--------|
| 1 | [Branch and commit](./phase-01-branch-and-commit.md) | 2-3h | done (PRs 88, 89 and 90 merged to main, 2026-12-03) |
| 2 | [Meet the pixel parity gate](./phase-02-parity-gate.md) | 10-16h | gate met 2026-12-03; merged |
| 3 | [Folder settings drawer (3.8)](./phase-03-folder-settings-drawer.md) | 5-8h | built 2026-12-03 (board 3.8 passes); merged |
| 4 | [Syncing state (3.9)](./phase-04-syncing-state.md) | 6-10h | built 2026-12-03; merged (board 3.9 is not gated whole-image, see parity results) |
| 5 | [Docs, review and PR](./phase-05-docs-review-pr.md) | 3-5h | done, not yet committed |

Phases 3 and 4 touch different files (Folders versus Sources) and can run in parallel after Phase 1.

## Acceptance criteria

- `git status` on `main` is clean; the work is on the feature branch in focused commits.
- Every Journey 3 board, including 3.8 and 3.9, reports zero differing pixels under the parity contract, or each remaining difference has written owner approval.
- `test-journey-2`, `test-journey-3`, `test-journey-3-ui`, `pnpm lint`, `pnpm typecheck`, `pnpm build` and `composer lint` pass in the container.
- An independent code review has run on the branch diff.

## Rollback

Revert the PR. Backend changes are additive, so no data migration is needed.

## Decisions (owner, 2026-12-03)

- The pixel parity gate is kept. No measured-checklist substitute.
- Folder settings keeps autosave. The drawer has no Cancel / Save changes footer; this is an approved difference from board 3.8.

## Unresolved questions

1. Archive-folder metadata shown on the Folders boards is not available from the API. Phase 2 stops for a decision when it reaches that board.
