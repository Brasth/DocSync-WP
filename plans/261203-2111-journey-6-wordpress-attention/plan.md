---
title: "Journey 6.3: Attention inside WordPress"
description: "Surface sync problems outside the plugin screens with a menu count, an admin-bar item, Dashboard notices and a Dashboard widget, using local data only."
status: pending
priority: P2
effort: "17-26h (estimate)"
branch: feat/journey-6-wordpress-attention
tags: [backend, frontend, feature]
blockedBy: [261203-2111-journey-3-close-out]
blocks: []
created: 2026-12-03
---

# Journey 6.3: Attention inside WordPress

## Outcome

Board 6.3 is implemented: a red count on the Document Sync menu and in the admin bar, a stalled-scheduler notice, a dismissible "Docs need attention" notice, and a Dashboard widget with three counts and up to three items. These need no email and no cron, so they still work when the scheduler is stalled.

Boards 6.1 (notification settings) and 6.2 (email, weekly summary, Slack) are tagged Next and are not in this plan.

## Design source

Canvas: https://claude.ai/code/artifact/9207332e-2948-47dc-ae79-831f5f055619. Board: `Notifications-In-WP.dc.html`.

## Current state (verified in source)

- No `wp_dashboard_setup`, `admin_bar_menu` or menu-count code exists in `src/`.
- `src/Admin/AdminPage.php` registers the menu. `src/Cron/CronHeartbeat.php` already detects a stalled scheduler. `src/Sync/SourceRepository.php` has a permission-filtered summary (capped at 500 sources). `POST /settings/health/run-cron` exists for administrators.

## Design decisions

- One PHP service, `AttentionSummary`, computes everything for the current user from stored data. It makes no Google request.
- The summary is cached per user in a short transient and invalidated when a source's sync status changes, so every admin page load does not scan sources.
- Surfaces are server-rendered PHP with one small stylesheet. No React bundle is added to the Dashboard.
- Counts respect the same permission filter as Sources: a user sees only rows they can act on. The stalled-scheduler notice is for administrators only.
- The widget's "Notifications" link belongs to board 6.1 and is omitted.

## Phases

| # | Phase | Effort (estimate) | Status |
|---|-------|--------|--------|
| 1 | [Attention summary service](./phase-01-attention-summary.md) | 5-8h | pending |
| 2 | [Menu count and admin bar](./phase-02-menu-and-admin-bar.md) | 3-4h | pending |
| 3 | [Dashboard notices](./phase-03-dashboard-notices.md) | 4-6h | pending |
| 4 | [Dashboard widget](./phase-04-dashboard-widget.md) | 3-5h | pending |
| 5 | [Tests, docs, PR](./phase-05-tests-docs-pr.md) | 2-3h | pending |

This plan has no dependency on Journeys 4 or 5 and can run in parallel with them. Phases 2, 3 and 4 are independent once Phase 1 lands.

## Acceptance criteria

- Board 6.3 passes the pixel parity gate inside a stock WordPress admin.
- With zero attention items, nothing is added to the menu, admin bar or Dashboard notices.
- Admin page load adds at most one cached option read when the summary is warm; the cold path is measured and recorded.
- Users without plugin access see none of these surfaces.
- `scripts/test-journey-6.mjs` passes with `composer lint`.

## Risks

| Risk | Mitigation |
|------|------------|
| Admin notices are a WordPress.org review concern when shown everywhere. | Show notices on the Dashboard screen only; dismissible for 7 days per user. |
| Summary scan slows wp-admin on large sites. | Per-user transient, invalidation on status change, existing 500-source cap with a `+` marker. |
| Counts leak other users' sources. | Reuse the existing permission-filtered summary; test with editor and administrator roles. |

## Rollback

Revert the PR. The only stored data is a transient and one user-meta dismissal timestamp; add both to `uninstall.php`.

## Decisions (owner, 2026-12-03)

- The widget's connection line shows reconnect-required connections only, with their Doc count. No expiry date is predicted, because the plugin does not know refresh-token expiry.

## Unresolved questions

1. Should "3 new drafts from Client folder A" count drafts since the user's last visit or in the last 7 days? This plan uses 7 days, which needs no new per-user state.
