---
title: "Journey 3: Daily Work UI (Sources, Folders, Account)"
description: "Bring the Sources and Folders daily-work screens to the approved nine-board design, adding the missing additive backend support the design needs."
status: completed
priority: P1
effort: "44-70h"
branch: main
tags: [frontend, backend, api, feature]
blockedBy: []
blocks: []
created: 2026-10-11
updated: 2026-12-03
---

# Journey 3: Daily Work UI

> Completed 2026-12-03 through the [Journey 3 close-out plan](../261203-2111-journey-3-close-out/plan.md), which carries the pixel parity results, the owner-approved differences, and the two boards added later (3.8 Folder settings, 3.9 Sources syncing). The status text below is the record as it stood on 2026-10-11.

## Outcome

Sources and Folders match nine approved boards (3.1-3.7, 7.1, 7.2 at 390px) with deterministic, zero-unapproved-difference capture parity. The design needs data the plugin did not return at plan time (per-document folder status, hierarchy, selected-ID actions, safe reason codes, account metadata), so Phase 2 adds additive backend and REST support. Overall plan status: **IN PROGRESS**. Phase 7 is **open**. Full product scope and frozen decisions remain in force. User authorized `$ak-cook --auto` with a DAG; bounded sibling UI work is allowed after contracts land. User already decided to continue with bounded jobs.

Nine isolated rendered states and nine native diagnostic PNGs now exist ([reports/visual-fixtures/](./reports/visual-fixtures/), [reports/visual-captures/](./reports/visual-captures/)). Exact RGB diagnostics are FAIL / STATE_MISMATCH — nine-board zero-unapproved-difference parity is **NOT accepted**. Evergreen owning docs were parent-accepted; independent review **NEVER STARTED**; final verification open. Original immutable workflow failed node remains unwaived; continuation jobs do not claim machine workflow complete.

## Confirmed decisions (frozen; no open gates)

- Mixed listing keeps the content-type filter. The Google-only filtered view matches the prototype exactly. "Everyone's" shows existing WP-permitted items owned by others, strictly read-only.
- My Account is an operator-safe panel/route reachable from editor navigation. It is not admin-only Setup and needs no new approval. Admin page slug stays `brasth-document-sync-for-google-docs-sources`; REST namespace stays `brasth-document-sync-for-google-docs/v1`.
- The existing workspace `healthy` count keeps its name and meaning and is not renamed. A new exact `synced` count is added beside it, never substituted for it. Row statuses are exactly Synced, Syncing, Changed, Error, Linked, Paused, Excluded. Safe reason codes are a separate field.
- Everyone's UI is read-only, but legacy routes are not blanket-refused: the existing explicit `transferOwnership: true` route keeps working with consent. New selected-watch actions enforce the watch owner.

## Execution DAG (authorized cook path)

Authoritative machine workflow remains `.rig/workflows/journey3-ui-continuation-20261011/spec.json` (immutable; see [execution-dag.md](./reports/execution-dag.md)). Human-readable execution order for continuation work:

```text
design-baseline
  → backend / API contracts
  → UI (bounded disjoint siblings after contracts):
       Sources | Folders | CSS | focused tests
  → integration
  → rendered 9-board + full regression
  → docs (evergreen owning surfaces)
  → independent provider review
  → final verification
```

After contracts, Sources / Folders / CSS / tests may run as file-disjoint siblings. Integration and later gates stay sequential. Reports under `reports/execution-dag.md` and `reports/implementation-results.md` hold job/provenance links; they are evidence indexes, not a new machine authority.

## Phases

| # | Phase | Effort | Status |
|---|-------|--------|--------|
| 1 | [Design baseline](./phase-01-design-baseline.md) | 4-6h | implemented-awaiting-final-review (9 exports + 65 checksums archived) |
| 2 | [Backend and API support](./phase-02-api-contracts.md) | 8-12h | implemented-awaiting-final-review |
| 3 | [Shell and Sources](./phase-03-shared-shell.md) | 6-10h | implemented-awaiting-final-review (bounded Sources/filter/grid + source polish accepted) |
| 4 | [Folders list and detail](./phase-04-folders-ui.md) | 10-16h | implemented-awaiting-final-review (inventory fix + folder final functional checks accepted) |
| 5 | [Empty, loading, reconnect, editor states](./phase-05-edge-states.md) | 6-10h | implemented-awaiting-final-review (fixtures/captures exist; pixel parity open) |
| 6 | [Phone 390px](./phase-06-responsive.md) | 4-6h | implemented-awaiting-final-review (phone captures exist; pixel parity open) |
| 7 | [Validation and docs](./phase-07-acceptance.md) | 6-10h | **IN PROGRESS / open** — docs verified; parity NOT accepted; review never started; final verify open |

Sum: 44-70h (4+8+6+10+6+4+6 = 44; 6+12+10+16+10+6+10 = 70).

## Reports

- [design-gap-analysis.md](./reports/design-gap-analysis.md): source versus board.
- [contracts.md](./reports/contracts.md): CURRENT versus PROPOSED REST shapes.
- [design-parity-contract.md](./reports/design-parity-contract.md): nine-board capture and acceptance rules (baseline archived; criterion unchanged).
- [execution-dag.md](./reports/execution-dag.md): DAG, original workflow failure, continuation jobs, review handoff failure, evidence links.
- [implementation-results.md](./reports/implementation-results.md): accepted bounded jobs, check IDs, pending gates.
- [validation.md](./reports/validation.md): checks actually run and open gates.
- [visual-comparison.md](./reports/visual-comparison.md): candidate PNG archive + exact RGB FAIL/STATE_MISMATCH diagnostics.
- [visual-captures/manifest.json](./reports/visual-captures/manifest.json): candidate SHA256 / dimensions / diagnostic rollup.

## Scope guardrails

- In: Sources, Folders, folder detail, empty/loading/disconnected/editor states, phone, additive REST/PHP, scoped CSS, `scripts/test-journey-3.mjs` / `scripts/test-journey-3-ui.mjs`.
- Out: redesign of Activity or Setup, a React recreation of the WP sidebar, Journey 4/5/6 features, any permission broadening.
- Preserved: Add Content, watch dialogs, imports, feedback, post-sync metabox, one-time imports, existing folder-watch data. UI truth and permissions preserved.
- Minimums: WordPress 6.4, PHP 8.1 (header/composer declare them; this plan does **not** claim a fresh minimum reproof or live Google OAuth).

## Cross-phase rollback

Revert the previous scoped commit. Backend changes are additive and compatible (old clients keep working), so a UI revert never needs a data migration. Bulk scope (selected actions, hierarchy, stop semantics) is never silently dropped to roll back; if deferred, it is a recorded scope change.

## Docs impact: major (owning docs verified; feature open)

README, `docs/system-architecture.md`, `docs/design-guidelines.md` were updated under job `20261011T155110Z-62079-afd3a80df12a48cb967857e1bb281ffa` (parent accepted; check `docs-whitespace-8678147c261e4f3699e1b83b662b4908`). **Docs verified; full feature NOT accepted.** No new commit/publish from the diagnostics/documentation job that refreshed these plan reports.

## Open facts / pending gates

See [validation.md](./reports/validation.md), [implementation-results.md](./reports/implementation-results.md), [visual-comparison.md](./reports/visual-comparison.md).

- Nine-board parity NOT accepted (diagnostics FAIL/STATE_MISMATCH).
- Independent review job `20261011T160743Z-62079-11407dd90da34c49b539543d3a82ae5a` never started (admission handoff refused); gate must not be relaxed.
- Unresolved design/data conflicts remain unapproved: Synced 3 vs 2; Docs/direct counts; Archive metadata gaps; 15px gutter/font env; Client folder C vs Contoso.
- Claude weekly quota blocked an earlier fixture job until Oct 14 07:00 Asia/Saigon (independent of review handoff failure).
