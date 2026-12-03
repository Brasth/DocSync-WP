---
phase: 5
title: "Tests, docs, PR"
status: pending
priority: P2
effort: "2-3h"
dependencies: [2, 3, 4]
---

# Phase 5: Tests, docs, PR

## Tasks

- [ ] Finish `tests/journey-6-contracts.php` (render output per role, dismissal window, run-now handler nonce and capability).
- [ ] Build a prototype-mirroring fixture and run the pixel comparison for board 6.3 with the Journey 3 close-out scripts; save diff images and results in `reports/parity-results.md`. WordPress's own Dashboard chrome is outside the crop.
- [ ] Docs: add an "Attention inside WordPress" section to `docs/design-guidelines.md`; update README (admin experience), `docs/system-architecture.md` (service, cache, invalidation), `docs/project-changelog.md`, `readme.txt`.
- [ ] Independent code review, fix findings, open PR, merge after approval.

## Verification

`node scripts/test-journey-6.mjs`, `composer lint`, `pnpm lint` (includes the no-`phpcs:ignore` check), `pnpm build`, plus Journey 2 and 3 suites.
