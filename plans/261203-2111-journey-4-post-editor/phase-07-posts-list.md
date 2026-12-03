---
phase: 7
title: "Posts list (board 4.5)"
status: pending
priority: P2
effort: "5-8h"
dependencies: [2]
---

# Phase 7: Posts list

## Goal

Add the status filter, bulk sync and view link to the WordPress posts list and restyle the Google Doc column.

## Files

- Modify: `src/Admin/PostListActions.php` (284 lines; split filter and bulk handling into `src/Admin/PostListFilters.php` and `src/Admin/PostListBulkSync.php`), `features/post-sync/list-entry-app.tsx`, `post-list-row-action-sync.ts`, `resources/css/components/journey-post.css`.

## Tasks

- [ ] Column: status pill with dot, then a short meta (relative time and Doc link; percent while syncing; reason and Fix for errors; "Doc edited today" and Sync for changed; "Not linked").
- [ ] Row actions: "Sync Doc" for linked posts, "Link Google Doc" for unlinked, "Syncing…" as text while running.
- [ ] Filter: a "Any Google Doc status" select in `restrict_manage_posts` with Needs attention, Changed, Not linked. Apply through `pre_get_posts` with a meta query, only on the main admin list query for enabled post types, after a capability check.
- [ ] View link "From Google Docs (n)" through `views_edit-{post_type}`; the count uses the existing summary query, not a new scan.
- [ ] Bulk action "Sync from Google Docs" through `bulk_actions-edit-{post_type}` and `handle_bulk_actions-edit-{post_type}`. Queue through `SourceBatchService`; skip unlinked, unowned and guarded posts; report queued and skipped counts in an admin notice. Verify the nonce WordPress supplies and per-post `edit_post`.
- [ ] Rename the top button to "Add from Google Docs".
- [ ] Success notice with "View post" after a list-triggered sync completes.
- [ ] Keep the native list-table footprint; no custom table markup.

## Acceptance

- Board 4.5 passes the pixel parity gate inside a stock WordPress admin.
- The filter and bulk action do nothing for users without rights and never affect other queries.

## Verification

`node scripts/test-journey-4.mjs`, `composer lint` (PHPCS, including nonce and capability sniffs).
