---
phase: 4
title: "Panel UI (boards 4.1, 4.2, 4.6)"
status: pending
priority: P1
effort: "9-13h"
dependencies: [2]
---

# Phase 4: Panel UI

## Goal

Make the post editor's Google Doc panel match boards 4.1, 4.2 and 4.6.

## Files

- Modify: `features/post-sync/post-meta-box-app.tsx` (split; it is 265 lines), `use-post-sync-actions.ts`, `source-inspector-summary.tsx`, `post-editor-content.ts`, `resources/css/post-sync-entry.css`.
- Create: `features/post-sync/post-panel-linked.tsx`, `post-panel-unlinked.tsx`, `post-panel-edit-guard.tsx`, `post-panel-menu.tsx`, `post-panel-loaded-banner.tsx`, `resources/css/components/journey-post.css`.

## Tasks

- [ ] Linked (4.1): Doc link, status pill with dot, one meta line (progress and step while syncing; last synced otherwise), primary Sync now, and a ⋯ menu with Change Doc…, Sync settings…, View activity, Detach…. Footer line: "Syncing replaces this post's content with the Doc."
- [ ] Guard (4.2): when `localEdits.detected`, replace the action area with the card: who edited and when, then three choices. Compare opens Review changes (Phase 6); Keep sets the policy; Sync anyway calls sync with `force` after a confirm. Show "Scheduled syncs are paused for this post until you choose."
- [ ] Policy set: show "WordPress version kept" with one action to resume syncing from the Doc.
- [ ] Unlinked (4.6): one sentence, one Link Google Doc button, and the first-sync revision note.
- [ ] Synced while open (4.6): top banner with Load synced content and Later; panel line "not loaded in this editor yet"; warn about unsaved edits. Reuse the existing apply logic in `post-editor-content.ts`; never replace editor content without the click.
- [ ] View activity links to Activity filtered to the post (Journey 5 URL contract; works with the current log screen if Journey 5 has not merged).
- [ ] Keep `legacy-elementor-upgrade-notice.tsx` behaviour; its controls move to the Sync settings dialog in Phase 5.
- [ ] Classic editor: verify the panel renders and the banner degrades to a reload prompt.

## Acceptance

- Boards 4.1, 4.2 and 4.6 pass the pixel parity gate at the sidebar width.
- All actions are keyboard reachable; busy and locked states say why.

## Verification

`node scripts/test-journey-4.mjs` (UI part), `pnpm lint`, `pnpm typecheck`, `pnpm build`.
