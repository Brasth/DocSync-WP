---
phase: 6
title: "Phone, tests, docs, PR"
status: pending
priority: P2
effort: "3-6h"
dependencies: [3, 4, 5]
---

# Phase 6: Phone, tests, docs, PR

## Goal

Ship board 7.3, finish tests and docs, and merge.

## Tasks

- [ ] 390px: the event drawer becomes a full page with a Back control; "This sync run" and "Technical details" are collapsed sections; Open post and Retry sync stick to the bottom; tap targets are 44px or more.
- [ ] Timeline at 390px: stacked rows, chips scroll sideways, filters collapse into one control.
- [ ] Add fixtures and `tests/journey-5-ui.test.ts`; wire both into `scripts/test-journey-5.mjs`.
- [ ] Build prototype-mirroring fixtures and run the pixel comparison for all six boards and save diff images and results in `reports/parity-results.md`.
- [ ] Docs: rewrite the "Logs" lines in `docs/design-guidelines.md` as an Activity section; update README (Sync Activity paragraph), `docs/system-architecture.md` (sync-log contract), `docs/project-changelog.md`.
- [ ] Independent code review, fix findings, open PR, merge after approval.

## Verification

```sh
docker exec -w $P $C node scripts/test-journey-2.mjs
docker exec -w $P $C node scripts/test-journey-3.mjs
docker exec -w $P $C node scripts/test-journey-5.mjs
docker exec -w $P $C pnpm lint && docker exec -w $P $C pnpm typecheck && docker exec -w $P $C pnpm build
docker exec -w $P $C composer lint
```
