---
phase: 1
title: "Design baseline"
status: pending
priority: P1
effort: "4-6h"
dependencies: []
---

# Phase 1: Design baseline

## Goal

Export the nine approved boards at original dimensions and freeze a deterministic capture contract, so later phases measure against real files and not a stretched screenshot.

## Context

- Source artifact: https://claude.ai/artifact/K2sEofV1Wo1ZAGKWuhgFbN (private key omitted on purpose). Inspected in the parent Chrome profile (Minh Huy) on 2026-10-11.
- Boards: Main (3.1), Folders (3.2), Folder-Detail (3.3), Sources-Empty (3.4), Sources-Loading (3.5), Sources-Disconnected (3.6), Sources-Editor (3.7), Phone-Sources (7.1), Phone-Folder (7.2 at 390px). Files: `Main.dc.html`, `Folders.dc.html`, `Folder-Detail.dc.html`, `Sources-Empty.dc.html`, `Sources-Loading.dc.html`, `Sources-Disconnected.dc.html`, `Sources-Editor.dc.html`, `Phone-Sources.dc.html`, `Phone-Folder.dc.html`.
- The export is NOT stored yet and the live plugin UI has NOT been compared. Do not use a stretched "Fill" screenshot as a baseline.
- Visual language to capture, not reinvent: white header with 1px border, teal active control underline, 4px control radius, 6px card radius, solid progress bar with 2px radius; measure height during baseline, solid status colors, dot pills, icon actions visible, keyboard focus visible.
- WP native chrome (admin sidebar, admin bar) is a separate boundary; the plugin does not recreate it in React.

## Files

Existing (read only): `docs/design-guidelines.md`, `resources/css/shared/*.css`, `resources/css/components/admin-shell.css`, `resources/css/components/setup-journey.css`.
Proposed (create): `plans/261011-0123-journey-3-daily-work-ui/reports/design-baseline/` containing per-board original-size HTML, CSS, assets and PNG, plus `manifest.json` (board, viewport, DPR, browser, fonts, locale, fixture, crop, checksum).
Reports already authored by this plan: `reports/design-parity-contract.md`, `reports/design-gap-analysis.md`.
No product code is touched.

## Tasks

- [ ] Open the artifact in the parent Chrome and export each of the nine boards at its original width/height as HTML, CSS, assets and PNG (no browser-fit scaling).
- [ ] Record capture environment in `manifest.json`: Chrome version, OS, DPR, viewport per board, font stack and whether fonts are installed locally, locale, timezone, fixture data set, crop rectangle.
- [ ] Mark prototype data (names, counts like 1,000+) as fixture-only so it is never shipped as production data.
- [ ] Measure per board: header height, tab underline, card/control radii, spacing rhythm, icon sizes, pill geometry, progress bar height, row heights, sticky bar height.
- [ ] Inventory interaction states per control: hover, focus-visible, selected, busy, disabled, error, menu open. Mark which states the boards actually show and which are derived.
- [ ] Map each board to the data it needs and mark verified/proposed in `reports/design-gap-analysis.md`.
- [ ] Define the isolated fixture used for parity runs (real production data is never used for pixel comparison).
- [ ] Record the WP chrome boundary: plugin screen content area only; crop excludes WP sidebar/admin bar.
- [ ] Review the contract with the owner before Phase 2 starts.

## Acceptance

- All nine boards exist as original-dimension files with a manifest; 390px boards are exactly 390px wide.
- The manifest names every variable that affects pixels (viewport, DPR, fonts, locale, data, crop).
- No stretched screenshot is referenced as a baseline anywhere.
- Gap analysis lists every board with current-versus-needed items marked verified or proposed.

## Test cases

1. Re-export one board twice: files are byte-identical or differences are explained.
2. Every board in `manifest.json` has a PNG whose pixel size equals viewport x DPR.
3. A grep for "Fill" or "stretched" in the baseline directory returns no baseline usage.

## Dependencies

None. Phases 2-7 wait on this phase (strict serial order).

## Risks

- Artifact access depends on the parent browser session; if the export fails, stop and ask rather than approximating from screenshots.
- Web fonts in the design may differ from the WP admin stack; record the difference as an approved item, not a silent tolerance.

## Rollback

Documentation-only. Delete `reports/design-baseline/` and redo the export; nothing in the product depends on it until Phase 7.
