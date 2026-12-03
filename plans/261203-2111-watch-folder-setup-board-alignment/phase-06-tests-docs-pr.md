---
phase: 6
title: "Tests, docs, PR"
status: pending
priority: P2
effort: "3-4h"
dependencies: [2, 3, 4, 5]
---

# Phase 6: Tests, docs, PR

## Tasks

- [ ] Add `tests/watch-folder-ui.test.ts` and `scripts/test-watch-folder.mjs` (pick, options, excludes, result states, Setup entry).
- [ ] Build prototype-mirroring fixtures and run the pixel comparison for the five boards; save diff images and results in `reports/parity-results.md`.
- [ ] Docs: update "Modal And Drive Browser" and "Setup Workspace" in `docs/design-guidelines.md`; README (first-source screen and Folders paragraphs); `docs/project-changelog.md`.
- [ ] Independent code review, fix findings, open PR, merge after approval.

## Verification

`node scripts/test-watch-folder.mjs`, Journey 2 and 3 suites, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `composer lint` in the container.
