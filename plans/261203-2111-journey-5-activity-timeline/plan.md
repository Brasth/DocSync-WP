---
title: "Journey 5: Activity timeline, event detail and dialogs"
description: "Rebuild the Activity log table as a timeline with inline fixes and an event-detail drawer, align the confirm, clear-log and feedback dialogs, and add the phone event view."
status: pending
priority: P1
effort: "30-46h (estimate)"
branch: feat/journey-5-activity
tags: [frontend, backend, api, feature]
blockedBy: [261203-2111-journey-3-close-out]
blocks: []
created: 2026-12-03
---

# Journey 5: When something goes wrong

## Outcome

Activity matches boards 5.1-5.5 and 7.3. Each error states what happened, what to do, and offers Retry sync in place. Details opens a drawer with a plain-language cause, fix steps, the run's timeline, copyable technical details and the source's earlier history.

## Design source

Canvas: https://claude.ai/code/artifact/9207332e-2948-47dc-ae79-831f5f055619. Boards: `Activity.dc.html` (5.1), `Activity-Detail.dc.html` (5.2), `Confirm-Dialogs.dc.html` (5.3), `More-Dialogs.dc.html` (5.4), `Feedback.dc.html` (5.5), `Phone-Activity.dc.html` (7.3).

## Current state (verified in source)

- UI: `resources/js/admin/features/sync-logs/` is a filterable table (`sync-logs-view.tsx` 481 lines, `sync-log-events-table.tsx` 288 lines), with `sync-log-recovery-hints.ts`, a summary strip and a clear dialog. Entry point is the `logs` Vite bundle.
- Data: events are stored per post in `_docsync_wp_sync_events` (limit 50, levels info/warning/error). `GET /sync-log` filters by `post_id`, `level`, `search`, `status`, `step`, `page`, `per_page`; `DELETE /sync-log` clears all or one post.
- Each entry carries `eventId`, `timestamp`, `level`, `status`, `step`, `progress`, `message`, `errorCode`, `syncStartedAt`, `syncUpdatedAt` and a `context` (lock, cron event, heartbeat, output type, presets).
- Feedback: `features/feedback/feedback-dialog.tsx` and `POST /feedback` exist.

## Design decisions

- No new storage. A "sync run" is the set of one post's events sharing `syncStartedAt`. The drawer builds the run timeline and "Earlier on this source" from one `GET /sync-log?post_id=` call.
- Additive REST only: a `since` filter, chip counts, an `errorCode`-keyed guidance payload, and stored-event totals for the clear dialog.
- Guidance text (what happened, how to fix) lives in one PHP map keyed by error code, extending `src/Google/DocsApiErrorMapper.php` and `src/Auth/OAuthConnectError.php` patterns, so the Sources banner, Activity and the Dashboard widget share it.
- New scoped stylesheet `resources/css/components/journey-activity.css`; `sync-logs.css` is retired once nothing imports it.
- The Transfer owner dialog on board 5.4 is tagged Next and is not built.

## Phases

| # | Phase | Effort (estimate) | Status |
|---|-------|--------|--------|
| 1 | [Baseline and contracts](./phase-01-baseline-and-contracts.md) | 4-6h | pending |
| 2 | [Backend: filters, counts, guidance](./phase-02-backend.md) | 6-9h | pending |
| 3 | [Timeline (5.1)](./phase-03-timeline.md) | 7-10h | pending |
| 4 | [Event detail drawer (5.2)](./phase-04-event-detail.md) | 6-9h | pending |
| 5 | [Dialogs (5.3-5.5)](./phase-05-dialogs.md) | 4-6h | pending |
| 6 | [Phone, tests, docs, PR](./phase-06-phone-tests-docs.md) | 3-6h | pending |

Phase 5 touches only dialog files and can run alongside Phases 3 and 4.

## Acceptance criteria

- Boards 5.1-5.5 and 7.3 pass the pixel parity gate (zero unapproved differences), using the capture and compare scripts from the Journey 3 close-out plan, Phase 2.
- Every error code the plugin can emit has guidance text or falls back to a safe generic message. No raw upstream error text is shown outside Technical details.
- Existing URL filters keep working; old `GET /sync-log` callers are unaffected.
- `scripts/test-journey-5.mjs` passes with the Journey 2 and 3 suites, lint, typecheck, build and `composer lint`.

## Risks

| Risk | Mitigation |
|------|------------|
| The board shows facts the plugin does not record (who triggered a run, Google HTTP status, word and image counts). | Phase 1 lists each field as available, derivable or absent. Absent fields are omitted, never invented. |
| 50 events per post limits "Earlier on this source". | Show what is stored and say so; do not raise the limit in this plan. |
| Guidance copy drifts from real causes. | One map, one test asserting every emitted code has an entry. |

## Rollback

Revert the PR. REST additions are optional fields and parameters.

## Decisions (owner, 2026-12-03)

- The connected Google email in event detail is shown to the connection's owner and to administrators (`manage_options`). Other viewers see "the connected account". This widens the current Sources rule, which hides cross-user Google identity; Phase 6 updates `docs/design-guidelines.md` and the README to say so.

## Unresolved questions

1. Should "Copy message for the owner" text be translatable only, or also editable before copying? This plan copies fixed text.
