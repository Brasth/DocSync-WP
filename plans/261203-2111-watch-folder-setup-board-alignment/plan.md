---
title: "Board alignment: Watch a folder (2.6-2.8) and setup results (1.6, 1.7)"
description: "Bring the watch-a-folder flow and the two setup result screens in line with boards added to the design after those features shipped."
status: pending
priority: P2
effort: "28-43h (estimate)"
branch: feat/watch-folder-setup-alignment
tags: [frontend, backend, feature]
blockedBy: [261203-2111-journey-3-close-out]
blocks: []
created: 2026-12-03
---

# Board alignment: Watch a folder and setup results

## Outcome

Watch a folder is the two-step dialog from boards 2.6 and 2.7, opened from the header button on every tab, followed by the first-import page from board 2.8. The Google sign-in error (1.6) and setup-done (1.7) screens match their boards.

## Design source

Canvas: https://claude.ai/code/artifact/9207332e-2948-47dc-ae79-831f5f055619. Boards: `Watch-Folder-Pick.dc.html` (2.6), `Watch-Folder-Options.dc.html` (2.7), `Watch-Folder-Result.dc.html` (2.8), `Setup-Connect-Error.dc.html` (1.6), `Setup-Done.dc.html` (1.7).

## Current state (verified in source)

- Watch flow: `features/doc-source-modal/folder-watch-confirm-panel.tsx` (256 lines) and `use-folder-watch-flow.ts` run inside the Doc source modal. Folder browsing uses `features/drive-browser/`. Progress after creation uses `features/activation/folder-watch-poller.tsx` and `folder-activation-result.tsx`.
- Backend: `POST /folders`, `/folders/{id}/inventory`, `/folders/{id}/items/{retry|sync|exclude}`, `/drive/folders/{folderId}/documents` exist.
- Setup results: `features/google-setup/oauth-connect-error-panel.tsx`, `features/activation/activation-result.tsx`, `features/google-setup/telemetry-consent-panel.tsx` exist.

## Design decisions

- Keep the existing create and inventory routes. Backend additions: watch creation accepts the Docs unticked in step 2 as initial excludes, if it does not already (Phase 1 verifies), and a batched folder-counts read for step 1.
- Every folder row shows its Doc and subfolder count, as on board 2.6 (owner decision, 2026-12-03).
- The dialog is a new feature folder, `features/watch-folder/`, reusing the Drive browser hooks. The old confirm panel is removed once the new dialog is the only entry.
- "Organise new posts" (category, author, child categories) is tagged Next on board 2.7 and is not built.
- Limits shown come from the backend (Docs per folder, subfolder depth). Do not hardcode the board's numbers.

## Phases

| # | Phase | Effort (estimate) | Status |
|---|-------|--------|--------|
| 1 | [Baseline and gap list](./phase-01-baseline-and-gaps.md) | 3-5h | pending |
| 2 | [Step 1: pick the folder (2.6)](./phase-02-pick-folder.md) | 9-14h | pending |
| 3 | [Step 2: settings and Docs (2.7)](./phase-03-options-and-docs.md) | 6-9h | pending |
| 4 | [First import page (2.8)](./phase-04-first-import.md) | 4-6h | pending |
| 5 | [Setup results (1.6, 1.7)](./phase-05-setup-results.md) | 3-5h | pending |
| 6 | [Tests, docs, PR](./phase-06-tests-docs-pr.md) | 3-4h | pending |

Phase 5 touches only setup files and can run alongside Phases 2-4.

## Acceptance criteria

- Boards 2.6, 2.7, 2.8, 1.6 and 1.7 pass the pixel parity gate (zero unapproved differences), using the capture and compare scripts from the Journey 3 close-out plan.
- Existing watches, their settings and the Setup first-source path keep working.
- Journey 2 and 3 suites still pass; a new `scripts/test-watch-folder.mjs` covers the dialog.

## Risks

| Risk | Mitigation |
|------|------------|
| Counting Docs and subfolders per folder row costs Google calls and quota. | One batched server request per listed page, bounded concurrency, short per-user cache, counts capped at the per-folder limit, rows render first and counts fill in. Measure calls per browse and record them. |
| Removing the confirm panel breaks the Setup "Watch a Drive folder" entry. | Setup opens the same new dialog; cover it in tests before deleting the panel. |

## Rollback

Revert the PR. Any backend addition is an optional request field.

## Decisions (owner, 2026-12-03)

- Step 1 shows Doc and subfolder counts on every folder row.

## Unresolved questions

1. Board 2.7 lists "Elementor · Feature Block" and "Elementor · Hero Page" in one Layout select, while Folder settings (3.8) uses separate Output and Layout controls. This plan uses the 3.8 pattern in both places for consistency. Confirm.
