---
phase: 3
title: "Shared shell and Sources"
status: pending
priority: P1
effort: "6-10h"
dependencies: [2]
---

# Phase 3: Shared shell and Sources

## Goal

Make Sources match board 3.1 inside the existing shared admin shell, with dynamic Sources/Folders tabs and an operator-safe My Account entry, without redesigning Activity or Setup.

## Context

- `resources/js/admin/shared/ui/admin-shell.tsx` already renders the Setup tab strip (`variant === 'setup'`) linking Sources, Folders, Activity, Settings by `admin.php?page=` slugs. Sources slug: `brasth-document-sync-for-google-docs-sources`.
- Sources currently: `resources/js/admin/app/sources-app.tsx`, `use-sources-app.ts`, `features/sources/{source-health-summary,sources-folder-watches,sources-table}.tsx`, `components/SourcesTable.tsx`, CSS `sources-table.css`, `sources-entry.css`.
- My Account is NOT admin-only Setup. It is an operator-safe panel/route reachable from editor navigation; reuse `features/google-setup/account-panel.tsx` content only where it exposes no site credentials. No new approval is required.

## Files

Existing, modify (do not recreate): `admin-shell.tsx`, `sources-app.tsx`, `use-sources-app.ts`, `source-health-summary.tsx`, `sources-table.tsx`, `sources-folder-watches.tsx`, `api/sources-api.ts`, `api/workspace-api.ts`, `src/Admin/AdminPage.php` (menu/tab visibility only), `resources/css/components/admin-shell.css`.
Proposed, create: `resources/css/components/journey-sources.css` (scoped), `features/sources/source-row-menu.tsx`, `features/sources/source-scope-filter.tsx`, `features/sources/my-account-panel.tsx` (reads current `/oauth/google/account`; unknown fields render "Unknown").

## Tasks

- [ ] Shell: add dynamic tab rendering for Sources and Folders (active tab teal underline, 1px white header per baseline). Leave the Activity and Setup shells visually untouched.
- [ ] Health summary: keep the existing Healthy count unrenamed; show the new exact Synced count where the board shows it; Attention, Syncing; `+` for capped totals.
- [ ] Filter row: search first, content-type filter retained, Google-only filtered view exactly as the prototype, scope control (Mine / Everyone's) from Phase 2.
- [ ] Rows: title, Google Doc link, one of Synced / Syncing / Changed / Error / Linked / Paused / Excluded, last sync, then actions. Safe reason shown from `reasonCode`.
- [ ] Row menu exactly: Edit, Open, Change Doc, Sync settings, Detach. No Exclude from search. Detach keeps a confirmation (destructive only).
- [ ] Everyone's rows are read-only in the UI: no menu mutations, no sync, no detach. Legacy REST behavior (explicit `transferOwnership` consent) is not removed.
- [ ] My Account entry in editor navigation, available to any role that can use the plugin; shows `googleAccountEmail`, scope, connected-at, token expiry, `hasRequiredScope`; missing data shows Unknown.
- [ ] Preserve Add Content, folder-watch dialogs, imports and feedback; verify they still open from Sources.
- [ ] Split `sources-app.tsx` only where a real boundary exists; keep files under about 200 lines.
- [ ] Add the scoped CSS file and register it in `AssetRegistry.php` only if the build requires it (inspect first).

## Acceptance

- 3.1 and 3.7 captures match the baseline under the Phase 1 contract.
- A role without Setup access reaches Sources and My Account and cannot see site credentials.
- Existing sync-all-changed, search, pagination and log links still work.

## Test cases

1. Operator (editor) loads Sources, sees My Account, no Setup link.
2. Everyone's row exposes no mutating control; new selected-watch REST calls by a non-owner are refused (Phase 2 test).
3. Row menu items equal the five names above, in order.
4. Capped total shows `+`.
5. Keyboard: tab order, Escape closes the menu, focus ring visible.
6. `pnpm typecheck`, `pnpm lint`, `pnpm build` pass in the container.

## Dependencies

Phase 2 complete. Blocks Phase 4.

## Risks

- Tab changes may affect other screens that share `admin-shell.css`. Mitigation: scope new rules under a journey class; screenshot Activity and Setup before and after.
- Row-menu names must not drift from the board; verify against the exported file.

## Rollback

Revert the scoped commit. CSS is isolated; API additions from Phase 2 stay compatible, so Sources falls back to the old table.
