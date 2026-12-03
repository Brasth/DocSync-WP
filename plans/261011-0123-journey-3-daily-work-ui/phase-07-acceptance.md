---
phase: 7
title: "Validation and docs"
status: pending
priority: P1
effort: "6-10h"
dependencies: [6]
---

# Phase 7: Validation and docs

## Goal

Prove the nine boards, permissions and batch behavior against the contract, then update docs for the shipped behavior.

## Context

- No `pnpm test` script exists (`package.json` has dev, build, i18n, lint, lint:*, typecheck). Journey 3 regression runs through the proposed `scripts/test-journey-3.mjs`, modelled on `scripts/test-journey-2.mjs`.
- The host is macOS; `node_modules` is Linux-built (esbuild mismatch), so JS tooling runs in the container. Plugin path in container: `/var/www/html/wp-content/plugins/brasth-document-sync-for-google-docs`; container `docsync-wp-devcontainer-wordpress-1`.
- Minimums: WordPress 6.4, PHP 8.1. Verify the current plugin header and `composer.json` (`php >=8.1`) at run time; older-version re-proof is not claimed unless run.

## Files

Existing, modify: `README.md`, `docs/system-architecture.md` (Sources/Folders sections, REST layer), `docs/design-guidelines.md` ("Sources And Logs" section), `docs/project-roadmap.md` and `docs/project-changelog.md` only if release notes are customary.
Created in Phase 2, extended here: `scripts/test-journey-3.mjs`, `tests/journey-3-*`.

## Commands (run in the container)

```sh
P=/var/www/html/wp-content/plugins/brasth-document-sync-for-google-docs
docker exec -w $P docsync-wp-devcontainer-wordpress-1 node scripts/test-journey-2.mjs
docker exec -w $P docsync-wp-devcontainer-wordpress-1 node scripts/test-journey-3.mjs
docker exec -w $P docsync-wp-devcontainer-wordpress-1 pnpm lint
docker exec -w $P docsync-wp-devcontainer-wordpress-1 pnpm typecheck
docker exec -w $P docsync-wp-devcontainer-wordpress-1 pnpm build
docker exec -w $P docsync-wp-devcontainer-wordpress-1 composer lint
```

Journey 2 stays green as a regression guard. `scripts/test-journey-3.mjs` does not exist yet.

## Tasks

- [ ] Capture all nine boards from the plugin with the Phase 1 environment (same viewport, DPR, fonts, locale, isolated fixture, crop) and diff against the baseline. Zero unapproved visible differences; tolerances are never loosened to pass.
- [ ] Run `scripts/test-journey-3.mjs`: role REST 403, invalid nonce, owner transfer (including legacy `transferOwnership`), one-time no sync, caps, batch partials, refresh, retained content.
- [ ] Walk menu-open, keyboard, hover, selected, error, busy states against the interaction inventory.
- [ ] Regression: Setup, Activity, Add Content, watch dialogs, post-sync metabox, imports, feedback.
- [ ] Verify real production data paths separately from the fixture (no prototype strings or counts shipped).
- [ ] Independent review of permission changes by an actual provider (future; the result is recorded, not assumed).
- [ ] Update README, system-architecture, design-guidelines after implementation; verify every doc claim against source and test output.
- [ ] Fill in `reports/design-gap-analysis.md` outcomes and `reports/validation.md` with real results.

## Acceptance

- All commands above exit 0 and outputs are saved to `reports/`.
- Nine captures diff clean against baseline or each difference is explicitly approved.
- Docs impact: major, completed and checked.
- Rollback path confirmed (see below).

## Test cases

See Phase 2 list (11 cases) executed end to end, plus: 9-board diff, 320/768 overflow check, Journey 2 suite still passing.

## Dependencies

Phase 6 complete (serial chain 1→2→3→4→5→6→7).

## Risks

- Pixel parity is sensitive to fonts and DPR; mismatch means fix the environment first, not the tolerance.
- No live Google account may be available; label any mocked Google behavior as mocked.

## Rollback

Restore the previous scoped commit. Backend contracts are additive and compatible, so a UI revert needs no migration. Bulk scope (selected actions, hierarchy, stop semantics) is not silently dropped; a deferral requires a recorded plan change.
