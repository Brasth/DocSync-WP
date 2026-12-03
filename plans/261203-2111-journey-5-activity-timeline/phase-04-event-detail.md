---
phase: 4
title: "Event detail drawer (board 5.2)"
status: pending
priority: P1
effort: "6-9h"
dependencies: [3]
---

# Phase 4: Event detail drawer

## Goal

Open one event in a right-side drawer with cause, fix, run timeline, technical details and history.

## Files

- Create: `features/sync-logs/activity-event-drawer.tsx`, `activity-run-timeline.tsx`, `activity-technical-details.tsx`.
- Modify: `use-activity.ts`, `journey-activity.css`, `features/feedback/feedback-dialog.tsx` (accept prefilled type and context).

## Tasks

- [ ] Reuse the drawer shell built for Folder settings (Journey 3 close-out, Phase 3). Extract it to `shared/ui/side-drawer.tsx` if it is not shared yet.
- [ ] Header: level pill, timestamp, title, Open post, Open Google Doc, "All events for this source".
- [ ] "What happened" and "How to fix it" from `guidance`, with the content-safe sentence when `contentSafe` is true. The cause text names the Google account email when `accountEmail` is present (owner and administrators), and says "the connected account" otherwise.
- [ ] Actions: Retry sync; "Copy message for the owner" copies fixed translatable text naming the Doc and the access needed.
- [ ] "This sync run": events sharing the entry's `runId`, in time order, with steps not reached shown as such.
- [ ] "Technical details": error code, source post, shortened Doc ID, output, background job state from `context`, plugin/WP/PHP versions. "Copy details" copies plain text. Fields classified absent in Phase 1 are omitted.
- [ ] "Report a problem" opens the feedback dialog as type Bug with the error code in the details field. No site URL, user identity or Doc content is added.
- [ ] "Earlier on this source": terminal events for the post from the same response.
- [ ] URL: `event=<eventId>` opens the drawer on load; closing removes it. Focus returns to the row's Details button.

## Acceptance

- Board 5.2 passes the pixel parity gate.
- An event whose post was deleted still opens, with post links hidden.
- Viewers without access to the post cannot open its event by URL.

## Verification

`node scripts/test-journey-5.mjs`, `pnpm typecheck`, `pnpm build`.
