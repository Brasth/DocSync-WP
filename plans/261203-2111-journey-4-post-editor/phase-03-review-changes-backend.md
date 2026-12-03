---
phase: 3
title: "Backend: review changes"
status: pending
priority: P1
effort: "10-16h"
dependencies: [1]
---

# Phase 3: Backend review changes

## Goal

Return what a sync would write, and how it differs from the current post, without changing anything.

## Files

- Create: `src/Sync/SyncReviewService.php`, `src/Sync/ContentDiff.php`, `src/Rest/SourceReviewController.php`.
- Modify: `src/Sync/SyncService.php` (extract the export-and-convert step so sync and review call the same code), `src/Rest/RestServiceProvider.php`, `src/Sync/MediaAssetImporter.php` (a no-write mode that returns image placeholders).

## Tasks

- [ ] Refactor, without behaviour change, so one method produces converted content from a source: export, layout or Elementor conversion, image references. `SyncService` then writes it; review does not.
- [ ] In review mode, images are not sideloaded. New images are reported by name as "will be added to the Media Library".
- [ ] `ContentDiff`: split both sides into top-level blocks (paragraphs, headings, images, lists, tables), align them, and label each as unchanged, changed, added or removed. Return counts and word totals for both sides. For Elementor sources, diff the extracted text per widget.
- [ ] `POST /sources/{postId}/review` returns `{ summary { changed, added, removed, titleChanged }, wordpress { syncedAt, words, blocks[] }, doc { modifiedAt, words, layout, blocks[] }, reviewToken }`.
- [ ] `reviewToken` binds the review to the Doc version. `POST /sources/{postId}/sync` with a token whose version is stale returns a conflict so the user reviews again.
- [ ] Guards: same capability and ownership checks as sync; per-user rate limit; request timeout; refuse while a sync is running; cache the converted result for a short time keyed by post and Doc version, in a transient, then delete it.
- [ ] Large-document fallback path: return a clear "too large to preview" result instead of running a multi-part export.
- [ ] Tests: a fixture synced for real equals the review's Doc side; review leaves post, revisions, media and meta untouched; stale token; rate limit; permission failures.

## Acceptance

- Parity test passes for Clean Article, Documentation, Plain Blocks and both Elementor presets.
- No write occurs during review (asserted by counting posts, attachments and revisions before and after).

## Verification

`node scripts/test-journey-4.mjs`, `composer lint`, and all earlier journey suites for sync regressions.
