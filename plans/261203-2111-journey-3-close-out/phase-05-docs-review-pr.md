---
phase: 5
title: "Docs, review and PR"
status: completed
priority: P2
effort: "3-5h"
dependencies: [2, 3, 4]
---

# Phase 5: Docs, review and PR

## Goal

Bring the owning docs in line with the canvas, get an independent review, and merge.

## Files

- Modify: `docs/design-guidelines.md`, `README.md` (Folders and Sources paragraphs), `docs/project-changelog.md`, `plans/261011-0123-journey-3-daily-work-ui/plan.md`.

## Tasks

- [x] `docs/design-guidelines.md`, Layout and Components: replace "Default card radius is 8px. Small controls may use 6px. Pills use full radius." with the canvas rule: controls and pills 4px, cards 6px, progress and health bars 2px. Add: solid colours only; one heading per card with at most one sentence; icon actions visible on hover, never hidden row actions. Check `--docsync-radius-sm`, `--docsync-radius-md` and `--docsync-radius-pill` usage in `resources/css/` and note which screens still use the old values.
- [x] Same file, Sources and Folders section: document the settings drawer (autosave kept), the Queued state, locked-action tooltip, Changed count and toasts.
- [x] Update the README Folders paragraph the same way. Add a changelog entry.
- [x] Mark the old Journey 3 plan complete with a link to this plan, once the gates pass.
- [x] Run an independent code review on the branch diff (`ak:code-review`). Fix confirmed findings; record rejected findings with the verification source.
- [x] Run the full Phase 1 check list.
- [ ] Commit, push and open the pull request for the docs and review fixes; merge after approval (owner).

## Acceptance

- Docs claims match source. Links resolve.
- Review completed and recorded in `reports/`.
- PR merged; `main` contains Journey 3.

## Outcome

- Docs updated: design guidelines, README, changelog, system architecture. The old Journey 3 plan is marked complete and links here.
- Review recorded in [reports/code-review-phases-3-4.md](./reports/code-review-phases-3-4.md), with a resolution table. Nine of ten findings are fixed; one is left unchanged with its reason.
- All checks and the pixel comparison pass. The changes are not committed yet.
