---
phase: 5
title: "Empty, loading, reconnect and editor states"
status: pending
priority: P1
effort: "6-10h"
dependencies: [4]
---

# Phase 5: Empty, loading, reconnect and editor states

## Goal

Implement boards 3.4 (empty), 3.5 (loading), 3.6 (disconnected) and 3.7 (editor) on top of the finished Sources and Folders surfaces.

## Context

- Existing building blocks: `shared/ui/{empty-state,loading-state,skeleton,status-pill,admin-notice}.tsx`, `resources/css/shared/empty-state.css`, `features/add-content/{connect-first,link-existing-posts,upload-files}.tsx`, `features/google-setup/oauth-connect-error-panel.tsx`.
- Link-existing keeps its `upload_files` capability gating (verify the exact check in `link-existing-posts.tsx` / `ImportController.php` before touching).

## Files

Existing, modify: `empty-state.tsx`, `loading-state.tsx`, `skeleton.tsx`, `sources-app.tsx`, `use-sources-app.ts`, `empty-state.css`, `features/add-content/connect-first.tsx` (only if reconnect needs it).
Proposed, create: `features/sources/sources-empty-cards.tsx`, `features/sources/sources-loading-rows.tsx`, `features/sources/sources-reconnect-banner.tsx`.

## Tasks

- [ ] Empty (3.4): three cards exactly Add Google Doc, Watch folder, Upload file. My Account is not a card. Each opens the existing Add Content / watch dialog; Upload file keeps `upload_files` gating (client flag `canUploadFiles` from `AssetRegistry.php`; server check in `ImportCommitter.php`); the card is hidden or disabled with a reason for users without it.
- [ ] Loading (3.5): skeleton rows with stable height, no layout shift when data arrives; controls disabled while loading; honor reduced motion.
- [ ] Disconnected (3.6): banner with a Reconnect action opening the existing OAuth flow. Content stays visible and retained. Reconnect is owner-scoped: only the affected owner's sources show Paused/needs-reconnect. Claim catch-up only after the Phase 2 test proves it.
- [ ] Missing account metadata renders "Unknown", never an invented time. `expiresAt` is described as access-token expiry; a valid refresh token is not shown as paused.
- [ ] Editor (3.7): Mine shows full actions; Everyone's shows existing WP-permitted others' items, read-only in the UI (legacy explicit-consent transfer route unchanged). No Settings link for users without access. No pending questions remain on this behavior.
- [ ] Error states use safe copy from `reasonCode`; no raw exception text.

## Acceptance

- Boards 3.4-3.7 match baseline captures.
- A user without `upload_files` sees no usable Upload file card.
- Reconnect does not pause or alter other owners' sources.

## Test cases

1. Empty site: exactly the three named cards, in order.
2. Loading → data: no layout shift (measured row-top positions).
3. Disconnected owner A: A's rows show reconnect state; owner B's rows unchanged.
4. Editor role: Everyone's rows have no mutating control; new selected-watch routes reject non-owners.
5. Missing `connectedAt` renders Unknown.
6. Build, typecheck, lint in container.

## Dependencies

Phase 4 complete. Blocks Phase 6.

## Risks

- Reconnect catch-up behavior is unproven today; do not promise it in copy until tested.
- Hiding Upload file changes the first-run funnel; confirm against the board, not intuition.

## Rollback

Revert the scoped commit; prior empty/loading components remain. Phase 2 contracts stay compatible.
