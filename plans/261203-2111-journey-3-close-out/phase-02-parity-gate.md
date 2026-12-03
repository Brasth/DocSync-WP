---
phase: 2
title: "Meet the pixel parity gate"
status: in-progress
priority: P1
effort: "10-16h"
dependencies: [1]
---

# Phase 2: Meet the pixel parity gate

## Goal

Pass the existing zero-unapproved-difference pixel gate for boards 3.1-3.7, 7.1 and 7.2. The gate is kept as written (owner decision, 2026-12-03).

## Context

`plans/261011-0123-journey-3-daily-work-ui/reports/design-parity-contract.md` defines the gate: identical capture conditions, zero differing pixels, or each difference approved by the owner in writing; font mismatch is fixed in the environment, never by tolerance.

`reports/visual-comparison.md` in that plan records FAIL or STATE_MISMATCH on all nine boards. Its listed causes fall into three groups, and each needs a different fix:

1. **Capture environment.** The baseline PNGs came from an export with an unknown font and browser environment and a 15px gutter.
2. **Fixture data and state.** Fixtures differ from the prototype: Synced 2 versus 3, 12 Docs / 7 direct versus 9 / 6, "Client folder C" versus "Contoso", a closed row menu versus an open one, two selected rows on folder detail.
3. **Real layout differences.** Unknown until groups 1 and 2 are removed.

## Files

- Create: `scripts/capture-design-baseline.mjs`, `scripts/compare-journey-captures.mjs` (reusable by later journeys), `plans/261203-2111-journey-3-close-out/reports/parity-results.md`.
- Modify: `scripts/build-journey-3-source-fixtures.mjs`, `scripts/build-journey-3-folder-fixtures.mjs`, `resources/css/components/journey-sources.css`, `journey-folders.css`, and the old plan's `reports/design-baseline/manifest.json`, `design-parity-contract.md`, `visual-comparison.md`.

## Tasks

- [ ] Re-capture the baseline in a known environment. Render each board's `.dc.html` source from the canvas (version `1796306942-08ab`) and the product fixture in the same Chrome build, viewport, DPR 1, locale, timezone and reduced-motion setting, in one script run. Record the environment in the manifest. This removes the unknown-font and gutter causes without changing the criterion. Keep the October PNGs as history.
- [ ] Confirm the nine board sources are unchanged since the October baseline by checksum; list any board that changed and re-measure it.
- [ ] Make the fixtures mirror the prototype exactly: titles, counts, statuses, dates, folder names, selection state and the open row menu on 3.1. Fixtures are test data; no prototype value ships in product code.
- [ ] Where the prototype shows data the API cannot return (Archive folder excluded/date/upstream metadata), stop and request a written decision: extend the fixture-only render path, or approve the difference. Do not invent API fields.
- [ ] Write `compare-journey-captures.mjs`: crop per the contract, compare raw RGB with no tolerance, output differing-pixel count, max channel delta and a diff image per board.
- [ ] Iterate: fix real layout differences in the scoped CSS and components until each board reports zero differing pixels.
- [ ] For any difference that remains for a product-truth reason, list it with a cropped diff image and ask for written approval. Unapproved differences keep the gate closed.
- [ ] Update the old plan's reports with the final per-board results, commands and environment.

## Acceptance

- All nine boards report zero differing pixels, or every remaining difference has your written approval recorded in `parity-results.md`.
- No tolerance, no product padding hack, no prototype sample value in shipped code.

## Risks

- Sub-pixel text differences between the design's inline-styled markup and the product's WordPress-admin CSS context can persist after fixtures match. These are fixed in CSS where a cause is found; otherwise they go to the approval list.
- This phase's effort is the least certain in the plan; the estimate assumes two or three fix-and-compare rounds per board.

## Verification

`node scripts/compare-journey-captures.mjs --journey 3` exits zero; `node scripts/test-journey-3-ui.mjs` and `pnpm build` still pass.
