---
phase: 8
title: "Tests, docs, PR"
status: pending
priority: P2
effort: "4-6h"
dependencies: [4, 5, 6, 7]
---

# Phase 8: Tests, docs, PR

## Tasks

- [ ] Complete `tests/journey-4-ui.test.ts` and fixtures; wire into `scripts/test-journey-4.mjs`.
- [ ] Build prototype-mirroring fixtures and run the pixel comparison for all six boards; save diff images and results in `reports/parity-results.md`.
- [ ] Manual pass in the dev site: block editor, classic editor, Elementor source, a real edit-then-scheduled-sync cycle.
- [ ] Docs: `docs/design-guidelines.md` (Post Sync Surfaces section), `docs/system-architecture.md` (guard, review endpoint, new meta), README (admin experience), `docs/project-roadmap.md` (record that review-before-sync shipped or was deferred), `docs/project-changelog.md`, `readme.txt` changelog.
- [ ] Independent code review with a security focus on the review endpoint and bulk action. Fix findings.
- [ ] Open PR, merge after approval.

## Verification

All journey suites (2, 3, 4, and 5 if merged), `pnpm lint`, `pnpm typecheck`, `pnpm build`, `composer lint` in the container.
