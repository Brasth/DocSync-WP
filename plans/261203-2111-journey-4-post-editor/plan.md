---
title: "Journey 4: Post editor panel, edit guard, review changes, posts list"
description: "Align the post editor panel and posts list with the design and add the backend for the edited-in-WordPress guard, review-before-sync, bulk sync and status filter."
status: pending
priority: P1
effort: "52-80h (estimate)"
branch: feat/journey-4-post-editor
tags: [frontend, backend, api, feature]
blockedBy: [261203-2111-journey-3-close-out]
blocks: []
created: 2026-12-03
---

# Journey 4: Edit and publish

## Outcome

The editor of a linked post sees the Google Doc panel from board 4.1. A post edited in WordPress since its last sync is protected (4.2) and can be compared with the Doc before syncing (4.3). The WordPress posts list gains the status filter, bulk sync and restyled column (4.5). Unlinked posts and "synced while open" behave as on 4.6. Sync settings is one dialog (4.7).

Board 4.4 (Choose a layout) is tagged Later and is not in this plan.

## Design source

Canvas: https://claude.ai/code/artifact/9207332e-2948-47dc-ae79-831f5f055619. Boards: `Post-Panel.dc.html` (4.1), `Post-Edited-Guard.dc.html` (4.2), `Review-Changes.dc.html` (4.3), `Posts-List.dc.html` (4.5), `Post-Unlinked.dc.html` (4.6), `Sync-Settings.dc.html` (4.7).

## Current state (verified in source)

- Panel: `src/Admin/PostSyncMetaBox.php` registers a classic meta box; `features/post-sync/post-meta-box-app.tsx` renders Link/Change Doc, Sync now, Detach, inline sync settings (Elementor toggle, preset, re-sync schedule) and an "Apply synced content" notice after a sync finishes while the editor is open.
- Posts list: `src/Admin/PostListActions.php` adds a status column, a row action and a top "Add" button through `restrict_manage_posts`. There is no status filter, no bulk action and no view link.
- Guard: none. No code compares the post to what the last sync wrote. `_docsync_wp_last_hash` hashes the Doc side.
- Review: none. `/preview` belongs to file import and `/compare` to post matching.

## Design decisions

- **Edit detection by content hash.** At the end of each successful sync, store a hash of the `post_content` the sync wrote (`_docsync_wp_synced_content_hash`). A post counts as edited when its current content hash differs. This ignores status, taxonomy and meta saves that `post_modified` would flag.
- **Safe default for existing sites.** A source with no stored hash is treated as not edited. The hash appears after its next sync. No backfill job.
- **Guard behaviour.** When edits are detected and no choice is stored, scheduled and bulk syncs skip the post with reason code `edited_in_wordpress`; a manual sync requires an explicit `force`. "Keep the WordPress version" stores a per-post policy that holds until the user clears it.
- **Review changes ships in v1** (owner decision, 2026-12-03). `docs/project-roadmap.md` deferred any preview until it is non-mutating, shares the real conversion path, and has rate limits, capability checks, timeouts and no content retention. Phase 3 is built to those conditions, and Phase 8 updates the roadmap to record the decision.
- Keep the classic meta box. Do not migrate to a block-editor plugin sidebar in this plan.
- New scoped stylesheet `resources/css/components/journey-post.css`; the `post-sync` bundle stays the only bundle on edit and list screens.

## Phases

| # | Phase | Effort (estimate) | Status |
|---|-------|--------|--------|
| 1 | [Baseline and contracts](./phase-01-baseline-contracts-gate.md) | 5-7h | pending |
| 2 | [Backend: edit guard](./phase-02-edit-guard-backend.md) | 9-14h | pending |
| 3 | [Backend: review changes](./phase-03-review-changes-backend.md) | 10-16h | pending |
| 4 | [Panel UI (4.1, 4.2, 4.6)](./phase-04-panel-ui.md) | 9-13h | pending |
| 5 | [Sync settings dialog (4.7)](./phase-05-sync-settings-dialog.md) | 4-6h | pending |
| 6 | [Review changes UI (4.3)](./phase-06-review-changes-ui.md) | 6-10h | pending |
| 7 | [Posts list (4.5)](./phase-07-posts-list.md) | 5-8h | pending |
| 8 | [Tests, docs, PR](./phase-08-tests-docs-pr.md) | 4-6h | pending |

Phases 2 and 3 are independent. Phase 7 is PHP-only in `PostListActions.php` and can run alongside Phases 4-6.

## Acceptance criteria

- Boards 4.1, 4.2, 4.3, 4.5, 4.6 and 4.7 pass the pixel parity gate (zero unapproved differences), using the capture and compare scripts from the Journey 3 close-out plan.
- A scheduled sync never overwrites a post whose content changed in WordPress since the last sync, unless the user chose "Sync from the Doc anyway".
- Sites upgrading see no behaviour change for a source until its first sync after the upgrade.
- The review endpoint writes nothing: no post update, no media, no revision, no stored Doc content.
- `scripts/test-journey-4.mjs` passes with all earlier journey suites, lint, typecheck, build and `composer lint`.

## Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| Guard pauses syncs users expect to run. | High | Hash-based detection, no-hash-means-clean default, visible Changed status and reason, one-click resolution. |
| Review differs from the real sync result. | High | Review calls the same conversion services with writes disabled; a test syncs a fixture and asserts the review output equals the written content. |
| WordPress normalises content on save, causing false edits. | Medium | Hash the content as read back from the database after the sync's own save. |
| Review doubles Google export calls. | Medium | Per-user rate limit, short cache keyed by Doc version, timeout. |
| Elementor-managed posts store content in meta. | Medium | Hash the Elementor data meta for Elementor sources; cover both in tests. |

## Rollback

Revert the PR. New meta keys are ignored by older code. Removing the guard restores overwrite-on-sync.

## Decisions (owner, 2026-12-03)

- Review changes (4.3) ships in v1.
- "Keep the WordPress version" blocks scheduled, bulk and manual syncs until the user resumes syncing from the Doc.

## Unresolved questions

1. Is the roadmap's feature freeze before the next release still in force for behaviour changes such as the guard?
