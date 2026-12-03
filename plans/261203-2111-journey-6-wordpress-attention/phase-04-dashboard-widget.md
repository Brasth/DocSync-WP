---
phase: 4
title: "Dashboard widget"
status: pending
priority: P2
effort: "3-5h"
dependencies: [1]
---

# Phase 4: Dashboard widget

## Goal

Add the Document Sync Dashboard widget with three counts and up to three items.

## Files

- Create: `src/Admin/AttentionDashboardWidget.php`.
- Modify: `src/Plugin.php`, `resources/css/attention.css` (enqueued on the Dashboard).

## Tasks

- [ ] Register through `wp_dashboard_setup` for users with plugin access.
- [ ] Header counts: Synced, Need attention, New drafts, with tabular numbers and the status colours from the design tokens.
- [ ] Item list (max three) from the summary: error item with reason and time, reconnect-required connection with its Doc count, new drafts from a folder with a Review link to the folder detail.
- [ ] Footer links: "Open Document Sync" and "Activity". Omit "Notifications".
- [ ] Empty state: one line saying everything is synced, plus the Open link.
- [ ] 4px controls, 6px card radius inside the widget body; no gradients.

## Acceptance

- Widget passes the pixel parity gate against board 6.3.
- Renders correctly with zero, one and capped counts.
