---
phase: 3
title: "Dashboard notices"
status: pending
priority: P2
effort: "4-6h"
dependencies: [1]
---

# Phase 3: Dashboard notices

## Goal

Show the two notices from board 6.3 on the Dashboard screen.

## Files

- Create: `src/Admin/AttentionNotices.php`.
- Modify: `src/Plugin.php`, `resources/css/attention.css`, `uninstall.php` (dismissal user meta).

## Tasks

- [ ] Stalled scheduler (administrators): "Scheduled syncs haven't run for <n> hours. WordPress's scheduler is stalled, so <m> syncs are waiting." Actions: "Fix in Sync health" (link) and "Run them now" (a nonce-protected admin-post action that calls the same code as `POST /settings/health/run-cron`, then redirects back with a result notice). Not dismissible while the condition holds.
- [ ] Docs need attention (any permitted user): "<n> Google Docs need attention. Your posts are fine; they just stopped updating." Action: "Review in Document Sync". Dismiss stores a timestamp in user meta and hides the notice for 7 days; a higher count after dismissal does not re-show it early.
- [ ] Render on the `index.php` Dashboard screen only. Use core notice classes; escape all output.
- [ ] Dismissal uses a small nonce-checked AJAX or admin-post handler with a capability check.

## Acceptance

- Notices match the board's copy and actions.
- No notice appears on other admin screens or for users without access.
- PHPCS passes without ignores (the repo forbids `phpcs:ignore`).
