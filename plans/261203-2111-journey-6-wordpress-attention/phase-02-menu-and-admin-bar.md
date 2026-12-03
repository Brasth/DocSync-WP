---
phase: 2
title: "Menu count and admin bar"
status: pending
priority: P2
effort: "3-4h"
dependencies: [1]
---

# Phase 2: Menu count and admin bar

## Goal

Show the needs-attention count on the Document Sync menu item and in the admin bar.

## Files

- Create: `src/Admin/AttentionMenuBadge.php`, `resources/css/attention.css` (plain CSS, enqueued admin-wide only when the count is above zero).
- Modify: `src/Admin/AdminPage.php` (menu title), `src/Assets/AssetRegistry.php`.

## Tasks

- [ ] Append WordPress's standard count bubble markup to the top-level menu title when `needsAttention` is above zero, with screen-reader text "<n> need attention".
- [ ] Add an `admin_bar_menu` node "Sync <n>" linking to Sources filtered to Needs attention. Show it in wp-admin only, not on the front end.
- [ ] Cap the displayed number with `+` when the summary is capped.
- [ ] No output when the count is zero or the user lacks access.

## Acceptance

- Matches board 6.3's menu and admin-bar treatment using core styles.
- Menu slug and submenu URLs are unchanged.
