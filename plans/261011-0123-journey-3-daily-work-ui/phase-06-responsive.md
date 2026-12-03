---
phase: 6
title: "Phone 390px"
status: pending
priority: P1
effort: "4-6h"
dependencies: [5]
---

# Phase 6: Phone 390px

## Goal

Match boards 7.1 (Phone Sources) and 7.2 (Phone Folder, 390px) exactly, and keep the layouts usable at 320px and 768px without inventing UI the boards do not show.

## Context

`resources/css/shared/responsive.css` holds shared breakpoints; new rules go in the Phase 3/4 journey CSS files under a media query so desktop is unaffected.

## Files

Existing, modify: `sources-table.tsx`, `folder-watch-table.tsx`, `folder-watch-inventory-panel.tsx`, `journey-sources.css`, `journey-folders.css` (created in Phases 3-4), `responsive.css` only if a shared rule is unavoidable.
Proposed: none beyond the Phase 3/4 files.

## Tasks

- [ ] Sources 7.1: each row is title plus meta/status pill plus a chevron; the whole row is the tap target and routes to the item. No forced three-dot menu and no desktop Doc text on phone.
- [ ] Folder 7.2: a "Showing" dropdown for the view filter; sticky bottom bar with Retry, Exclude and Clear when a selection exists (no extra confirmation).
- [ ] Tabs and chips scroll horizontally; every touch target is at least 44px.
- [ ] Do not add a sticky header, a search bar, or a dropdown that replaces the chips unless the board shows it.
- [ ] Check 320px and 768px for overflow and truncation; long titles ellipsize; RTL and long-title fixtures included.
- [ ] Respect `prefers-reduced-motion`.

## Acceptance

- 7.1 and 7.2 captures at 390px match baseline under the Phase 1 contract.
- No horizontal page scroll at 320px; only tabs/chips scroll.

## Test cases

1. Row tap navigates; no nested interactive element inside the row.
2. Selection bar is sticky and does not cover the last row (bottom padding).
3. Computed tap target heights ≥ 44px for rows, chips, bar buttons.
4. 320/768 screenshots reviewed for overflow.
5. Build, typecheck, lint in container.

## Dependencies

Phase 5 complete. Blocks Phase 7.

## Risks

- Phone board elements may conflict with desktop semantics (menu vs chevron); keep the phone variant behind the media query and keep desktop unchanged.

## Rollback

Revert the scoped commit; desktop layouts are unaffected because phone rules are query-scoped.
