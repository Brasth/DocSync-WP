# Code review: folder settings drawer and Sources syncing state

Scope: `git diff c8f449c..985e516 -- src resources scripts tests` (25 files, about 1,600 added lines), commits 1c9a002 and 985e516. Read-only review. Typecheck passes (`pnpm -s typecheck`) and `node scripts/test-journey-3-ui.mjs` passes, 27 of 27, inside the dev container.

No critical defects were found. There are no trust-boundary or data-exposure problems. One high-priority accessibility defect contradicts an acceptance criterion the phase file marks as done. The other findings are medium or low.

## Findings, most severe first

### 1. High: closing the drawer does not return focus anywhere; focus falls to the document body (confirmed)

`resources/js/admin/features/folder-watches/folder-watch-settings-drawer.tsx:283-287`

The drawer uses a controlled `Dialog.Root` with no `Dialog.Trigger`, and `Dialog.Content` has no `onCloseAutoFocus`. In the installed `@radix-ui/react-dialog@1.1.17`, the modal content's close handler is `event.preventDefault(); context.triggerRef.current?.focus();` (`dist/index.mjs:148-151`). With no Trigger, `triggerRef.current` is null. The default return to the previously focused element is cancelled, and nothing else gets focus.

Failure scenario: on phone, a keyboard or screen-reader user activates Settings, changes a value, and presses Escape or Close. Focus goes to `<body>`, and the next Tab starts again at the top of the WordPress admin. On desktop, the drawer opens from the "Manage Docs & settings" menu item: from the list (which navigates, so the opener is gone) or from the detail page menu (the menu closes). Both also end on `<body>`. The phase 3 checklist says "focus returns to the Settings button" and is ticked, but the code does not do this.

Fix: pass `onCloseAutoFocus={(event) => { event.preventDefault(); returnFocusTarget()?.focus(); }}` to `Dialog.Content`. The target should be the phone Settings button when it exists, otherwise the detail page `<h1>` (given `tabIndex={-1}`) or the folder actions menu trigger. A ref passed from `FolderWatchDetailPage` is enough. Add a test that mounts the drawer open, closes it, and checks `document.activeElement`.

### 2. Medium: every autosave disables every drawer control, so the focused control loses focus after each change (confirmed from source; screen-reader effect not run)

`folder-watch-settings-drawer.tsx:87` (`const locked = busy || readOnly`), with `features/folder-watches/use-folder-watches.ts:105` (`saveWatch` sets `busy` to true for the whole request).

Every control in the drawer, including the Pause and Stop buttons, gets `disabled={locked}`. Each change calls `saveWatch`, which sets `busy`, so every control becomes disabled while the request runs. Under the HTML focus fixup rule, a focused element that becomes disabled loses focus to the body. Radix `FocusScope` ignores a focusout whose `relatedTarget` is null, so focus does not come back.

Failure scenario: a keyboard user on "Create drafts" presses Down Arrow to pick "Publish right away". The change saves, both radios are disabled, focus drops out of the dialog, and the screen reader's place is lost. On Windows, arrow keys on a closed `<select>` change the value one step at a time, so moving the schedule from "Use site default" to "Weekly" means several saves and several focus losses. The owner chose "the existing busy lock", so the lock can stay. Only the way it is applied is the problem.

Fix: keep the guard in `change()` (it already returns early when locked), and stop disabling the control that has focus. One option is `aria-disabled` plus the `change()` guard while `busy`, keeping real `disabled` for `readOnly` only.

### 3. Medium: the "syncs in parts" toast promises a result toast that never arrives once polling times out (confirmed)

`resources/js/admin/app/use-source-sync-progress.ts:66-75` and `:122-128`; `features/post-sync/background-sync-poller.tsx` (`longRunningMs = 600000`).

The large-document toast says "You can leave this page; we'll tell you when it's done." After 10 minutes, `handleSourcePollingTimeout` calls `stopTrackingSource`. That unmounts the `BackgroundSyncPoller` (Sources renders one poller per tracked ID), so `handleSourceTerminal` never runs. The info toast never auto-dismisses and stays on screen, and a separate page notice says "Still syncing. Refresh sources…". `largeDocAnnounced` is also not cleared on timeout. If the same post is synced again in that session, the large-document toast is not shown.

Failure scenario: a large Doc is imported in parts by WP-Cron over more than 10 minutes. The user waits for the promised result and none comes.

Fix: on timeout, call `dismissToast('large-' + postId)` and `largeDocAnnounced.current.delete(postId)`, or replace the info toast with a "still syncing" toast. Alternatively, reword the info toast so it does not promise a result.

### 4. Low: a save error left over from before Stop reappears the next time the drawer opens (confirmed)

`features/folder-watches/folder-watch-detail-page.tsx:519-524` (and `:497`)

`saveError` is only cleared in `onOpenChange(false)`. Radix calls that for Escape, overlay click, and Close, but not when the parent sets `open` to false. `onStopRequest` closes the drawer with `setSettingsOpen(false)` and does not clear `saveError`.

Failure scenario: a save fails, the user clicks "Stop watching…", cancels the confirmation, then reopens settings from the menu. The drawer shows "Not saved, and the setting was put back: …" for an attempt the user has already moved past.

Fix: call `setSaveError('')` in `onStopRequest`, or clear it whenever `settingsOpen` becomes true.

### 5. Low: a failed save is reported twice, and the page error stays after the drawer closes (confirmed)

`use-folder-watches.ts:112-116` and `folder-watch-settings-drawer.tsx` (error paragraph with `role="alert"`)

`saveWatch` already calls `setNotice({ type: 'error' })` and `speak(message, 'assertive')`. The drawer then renders the same message in a `role="alert"` paragraph. Screen readers hear the error twice. Closing the drawer clears the drawer's error, but the page notice behind it remains, still saying the save failed with no mention that the value was put back. Fix: give `saveWatch` a flag to skip the page notice and announcement when the caller shows the error inline.

### 6. Low: the Sync now button is replaced by a different element when the row locks, so focus is lost (confirmed)

`features/sources/source-status-cell.tsx:104-127`

The unlocked state renders a bare `<button>`. The locked state renders `<span class="dsd-lock"><button …/></span>`. Because the element type at that position changes, React unmounts the focused button. `busy` also disables it during the request. The old code removed the button entirely, so this is not a regression. However, the new comment says the button "stays focusable", and that is only true for users who arrive after the row has locked. A keyboard user who presses Sync now ends up on `<body>`. Fix: always render the `<span>` wrapper, and use `aria-disabled` rather than `disabled` while `busy`.

### 7. Low: toasts can be announced twice (mechanism confirmed in source; not checked with a screen reader)

`use-source-sync-progress.ts:33` and `features/sources/source-toast-stack.tsx:43`

`pushToast` calls `speak(...)`, and every toast also renders as `role="status"`. When a toast is added to a region that is already showing, some screen-reader and browser combinations announce both the `speak` message and the new status node. Fix: keep `speak`, and drop `role="status"` from the toast (or use `role="group"`).

### 8. Low: smaller accessibility gaps in the drawer and row menu (confirmed)

- `folder-watch-settings-drawer.tsx:131-142`: the Output selector uses `role="radiogroup"` and `role="radio"` on two buttons. Both buttons are in the Tab order and there is no arrow-key handling. The ARIA radio pattern expects one tab stop and arrow-key movement. Native radios, as used for New Docs, would avoid this.
- `folder-watch-settings-drawer.tsx:223`: the schedule `<select>` has the accessible name "Folder schedule", while its visible label is "Check for new Docs and re-sync". Voice-control users who say the visible label will not reach it (WCAG 2.5.3). Remove the `aria-label` and let the wrapping `<label>` name it.
- `features/sources/source-row-menu.tsx:212`: the reason a menu item is locked is only in `title`. Sighted keyboard users moving through the menu never see it. Screen readers may read it as a description. The accepted "tooltip is hover/focus only" note covers the Sync now tooltip, not this.

### 9. Low: test gaps (confirmed)

- No test covers the main phase 3 requirement: a failed save restores the stored value and shows the error in the drawer (`FolderWatchDetailPage.commitDraft` catch path). Only `FolderWatchSettingsSections` is tested, and it does no saving.
- No test covers `useSourceSyncProgress` with `toasts: true`: the large-document toast appears once, the result toast replaces it, error versus success wording, and `skipped` wording. No test confirms that the `use-admin-app` path (no toasts) still sets the page notice.
- No test covers `&settings=1` opening the drawer on mount, closing it removing the flag, or a change of watch closing it.
- No test covers focus return on close. That test would have caught finding 1.
- `tests/journey-3-contracts.php:561`: the assertion message still says "only displayStatus, reasonCode, ownerId, readOnly added", but the check now also allows `remoteModifiedTime`.

### 10. Low: the phone list shows a 0% progress bar on Queued rows (confirmed)

`features/sources/sources-content-table.tsx:295-298`

On phone, the pill now says "Queued", but a progress bar is still drawn for every Syncing row, including queued ones. Desktop deliberately shows no percentage for Queued, so the phone view gives a mixed signal. Fix: also require `!isQueuedSource(source)` before drawing the phone bar.

## Checked and found sound

- **Data exposure, `syncMessage`.** It is only rendered while the display state is Syncing. Every write that sets `syncing` uses a fixed translated step message (`SyncService.php` around lines 420-1250, for example "Exporting Google Doc."). Error rows never render it, and the test "a failed row never shows its stored message" covers this. Error toasts use fixed text and never `syncError`.
- **Data exposure, `remoteModifiedTime`.** It is a Drive timestamp from post meta. It is added only through `SourceDisplayStatus::decorate`, which runs on rows the viewer may already list. `googleModifiedTime` is already exposed, and Changed already tells viewers the Doc was edited, so nothing new is revealed. The extra `getRemoteModifiedTime` call per row reads cached post meta, so there is no new N+1 query. The content-provenance contract test strips the new key correctly.
- **Shared `RowMenu`.** `lockedReason` is optional. Folder menus never set it, so their behavior is unchanged. A locked item ignores clicks and Enter and keeps the menu open.
- **Shared `useSourceSyncProgress`.** With `toasts` off (`use-admin-app.ts`), `handleSourceStatus` and `handleSourceTerminal` behave as before. The only new effect, deleting from an empty `largeDocAnnounced` set, does nothing. Toast state uses functional updates, so there are no stale-closure bugs.
- **Save races in the drawer.** Because `busy` locks the drawer during a save, saves cannot overlap. The rollback's use of the `watch` prop captured at call time is therefore correct: on failure, `watch` is still the stored record. `requestedDraft` guards late responses.
- **URL handling.** `openWatch` sets or clears `settings`, `closeWatch` drops it, and closing the drawer removes it with `replaceState`, so reload and Forward do not reopen it. The `mounted` ref keeps a drawer opened by the URL open on first render. The app does not use `StrictMode`, so the effect does not run twice.
- **Read-only drawer.** Every input and select is disabled, `change()` also refuses edits, and Pause and Stop are hidden. The server still enforces ownership.
- **i18n.** All new strings use the plugin text domain, and `sprintf` placeholders have translator comments. Lower-casing "Just now" and "Yesterday" compares translated strings, which is correct.
- **Health summary.** The Changed count replaces Needs attention only when there are no errors and at least one changed row, and this is tested.

## Plan follow-ups (not edited)

- Phase 3: the "focus returns to the Settings button" checkbox is ticked but not met (finding 1).
- Phase 4: the plan says the success toast offers "View post". The code shows "Edit post" on success and "Details" (logs) on error. Confirm this against the board.

## Unresolved questions

- Can a large-document sync run longer than the poller's 10-minute limit in practice? This decides whether finding 3 is cosmetic or user-visible.
- Desktop has no Settings button. Where should focus go when the drawer closes there: the detail `<h1>` or the actions menu trigger?

## Resolution (2026-12-03)

Each finding was checked against the source before it was changed. All checks passed afterwards: type check, both lints, PHP lint, Journey 2 (235 checks), Journey 3 (183 PHP and 7 API), 27 UI tests, the production build, and the pixel comparison (11 of 11 boards pass with no new approved differences).

| Finding | Outcome |
| --- | --- |
| 1. Drawer close drops focus | Fixed. The detail page now sends focus to the phone Settings button, or to the folder heading on desktop where no Settings button exists. |
| 2. Autosave disables the focused control | Fixed. Controls stay enabled during a save and are marked `aria-disabled`; changes made during a save are ignored, so saves still cannot overlap. Controls are disabled only for read-only viewers. |
| 3. Large-Doc toast outlives a poller timeout | Fixed. The timeout handler dismisses the toast and clears the announced flag. |
| 4. Stop leaves a stale save error | Fixed. |
| 5. A failed save is reported twice | Not changed. The page notice comes from the shared `saveWatch`, which the inline folder row also relies on (`use-folder-watches.ts`); removing it there would leave that row with no error report. The drawer alert stays because the notice is hidden behind the overlay. |
| 6. Sync now remounts when the row locks | Fixed. The wrapper is always rendered. The Sources boards still match with zero pixel difference. |
| 7. Toasts announced twice | Fixed. The toast items are no longer live regions; `speak` announces each one once. |
| 8. Output radio group, schedule label, locked menu reason | Fixed. The Output group moves with arrow keys and has a single tab stop; the selects use their visible labels; the locked reason is also in screen-reader text. |
| 9. Test gaps | Partly done. The stale contract message is corrected and the toast test now checks that items are not live regions. Focus return, failed-save rollback and the `settings=1` route are still not covered: the UI tests run in a renderer without a DOM, so focus cannot be asserted there. |
| 10. Phone Queued rows show a 0% bar | Fixed. |

Plan follow-ups: the phase 3 focus checkbox is now true. The success toast says "Edit post" because a source record carries an edit link and no public permalink; this is a deliberate deviation from the phase 4 wording.

Unresolved questions carried forward: whether a large-document sync can exceed the 10-minute poll limit in practice, and whether the heading is the right desktop focus target.
