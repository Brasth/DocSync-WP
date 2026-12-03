# Journey 3 pixel parity results

Date: 2026-12-03. Gate: zero differing pixels, or owner-approved difference. Status: **11 of 11 boards pass the comparison script. Board 3.9 passes only because its whole image is an approved difference; it was checked by region instead (see "Board 3.9" below).**

## How it was measured

- `node scripts/capture-journey-boards.mjs` then `node scripts/compare-journey-captures.mjs` (host; needs Google Chrome).
- Fixtures are rebuilt inside the dev container first (`build-journey-3-source-fixtures.mjs`, `build-journey-3-folder-fixtures.mjs`).
- Design board and product fixture are captured by the same headless Chrome 158, same run, DPR 1, en-US, UTC, reduced motion, sRGB.
- Crop per the parity contract: desktop `x=160` onward, phone `y=46` onward. Tolerance: none.
- Raw output: `parity/results.json`, `parity/environment.json`. Images (`baseline/`, `candidate/`, `diff/`) are generated locally and not committed.

## Results

| Board | Slug | Differing px before | Unapproved now | Approved px (items) | Status |
|---|---|---:|---:|---|---|
| 3.1 Sources | main | 41,427 | 0 | 99,169 (1, 2, 18) | PASS |
| 3.2 Sources empty | sources-empty | — | 0 | — | PASS |
| 3.3 Sources loading | sources-loading | — | 0 | — | PASS |
| 3.4 Sources disconnected | sources-disconnected | — | 0 | 611 (6) | PASS |
| 3.5 Sources editor | sources-editor | — | 0 | 117,836 (4, 18) | PASS |
| 3.6 Folders | folders | 81,626 | 0 | 600 (8) | PASS |
| 3.7 Folder detail | folder-detail | 221,097 | 0 | 566 (9, 14) | PASS |
| 3.8 Folder settings | folder-settings | 260,614 | 0 | 249,680 (15, 16, 17) | PASS |
| 3.9 Sources syncing | sources-syncing | 306,324 | 0 | 306,324 (19) | PASS (not gated) |
| 7.1 Phone Sources | phone-sources | 13,248 | 0 | 12,278 (1, 3) | PASS |
| 7.2 Phone Folder | phone-folder | 78,185 | 0 | 623 (9) | PASS |

"Before" is the first same-browser capture of this phase, where one was recorded. "Unapproved now" is what the gate counts.

## Causes fixed

- Shared `box-sizing: border-box` vs the boards' content-box sizes: menus, chips, table cells, property chips.
- Text split across several nodes shifted glyphs by a sub-pixel: sentences now render as one text node (row meta, alerts, docs line, post and modified cells).
- Inline button inside a sentence snapped differently than the board's inline link ("Link existing posts").
- Input line-height, loading toolbar alignment, Folder detail column widths, icon button size (30px), selection-bar close glyph, card corner covered by an inner background.
- Folders header now has "Add content" and a plus icon on "Watch a folder".
- Phone: title weight and colour, row height (69px), checkbox alignment, no icon on "Scan now", alert sentence.
- Product additions needed by the boards: next scheduled run time in the health line (`cronHealth.nextRunAt`), "Synced by <name>" for read-only rows (`syncOwnerDisplayName`). Both additive REST fields.

## Remaining differences (owner decision needed)

Each line is something the board draws that the product cannot draw truthfully today. Options per line: approve the difference, or ask for the feature.

Sources (3.1, 7.1)
1. Board shows "3 Synced" but only 2 rows are synced; it counts the Linked doc. Product shows 2. Affects number, chip and bar.
2. Row 1 action icons sit 1–2px off: the board uses a link there and buttons in other rows. Matching row 1 breaks row 5.
3. Phone: the board is a fixed 844px frame, so its list card is squeezed 3px and the last row overflows the card. Product page grows normally.

Sources editor (3.5)
4. Board text "managed by [Administrator]" is a placeholder. Product says "an administrator".

Sources disconnected (3.4)
5. Board shows sign-out time "on Oct 10, 3:12 AM", a "Last successful sync" line and "they'll catch up automatically". Product does not record the first two; the existing UI test forbids the catch-up promise.
6. Row date drawn as "Oct 10, 2:00 AM"; product uses the relative format used everywhere else.

Folders (3.6)
7. Board shows the Drive parent path ("Clients / Acme") under each folder. Product has no path data; needs a Drive lookup. This one line shifts the two rows below it, which is most of the 33k pixels.
8. Board shows no "includes subfolders" on Client folder C, while board 3.7 shows Subfolders ticked for the same folder.

Folder detail (3.7, 7.2)
9. Counts disagree inside the board: "7 of 9 sync", "9", "3 folders · 6 Docs", yet it lists 7 Docs. Product shows what the fixture holds.
10. Breadcrumb "Clients /" parent path (same missing data as 7).
11. Folder rows show a modified date; product shows "—" (not in the inventory API).
12. Folder rows say "3 posts"; product says "3 Docs" because it counts Docs, not created posts.
13. Archive folder drawn as "Excluded · include" on desktop and hidden on phone. Product has no folder-level exclude.
14. Select-all drawn unchecked with 2 rows selected; product shows the indeterminate state.

Deliberate matches of board inconsistencies (say if unwanted)
- "Watch a folder" on Folders has no drop shadow, unlike "Add content" on Sources (`dsd-btn--flat`).
- Phone header title uses `#17202a`; desktop uses `#12213a`.
- Selection-bar "×" uses Arial, as the board's unstyled button does.

## Owner decisions (2026-12-03)

| Items | Decision |
|---|---|
| 1, 2, 3, 4, 6, 8, 9, 14 | Approved as differences (board mistakes and prototype artefacts). |
| 7, 10 | Build: show the Drive parent path on Folders and Folder detail. |
| 11, 12 | Build: folder modified date; "N posts" count. |
| 13 | Build: exclude or include a whole subfolder. |
| 5 | Match the board fully: sign-out time, last successful sync, and the catch-up sentence. |

## How approvals are applied

`parity/approved-differences.json` lists one rectangle per approved difference, with its item number and reason. `compare-journey-captures.mjs` still compares every pixel: a differing pixel inside a rectangle is counted as approved and drawn amber in the diff image; one outside still fails the board. Each rectangle is the measured extent of that difference, so a new difference next to it is not covered.

All approved items (1, 2, 3, 4, 6, 8, 9, 14) are now in the file. Items 8 and 9 ("6 Docs") were added after the parent path landed and the boards were re-captured.

## Features built for items 5, 7, 10-13

| Items | What the product does now |
|---|---|
| 5 | Records the time Google first refuses the stored sign-in and shows it in the reconnect banner with the board's catch-up sentence. The paused summary shows "Last successful sync". |
| 7, 10 | Stores the Drive folders above each watched folder and shows them on Folders rows and before the Folder detail trail. |
| 11, 12 | Folder rows show the Drive modified date and "N posts" (Docs in that folder tree that have a post). |
| 13 | A whole subfolder can be excluded and included again. Its Docs, nested folders included, show as Excluded and are not imported. |

Additive REST fields: account `signedOutAt`; workspace `sourceSummary.mineLastSyncedAt`; folder record `excludedFolderIds`, `parentPath`; inventory folder `postCount`, `modifiedTime`, `excluded`; inventory Doc `hasPost`, `excludedByFolder`. `PATCH /folders/{id}` accepts `excludedFolderIds`. New user meta `_docsync_wp_google_signed_out_at`, removed on uninstall.

Behaviour changes and choices to review:

1. A connection whose refresh Google rejects (`invalid_grant`) now reports `reconnect_required`. Before, it stayed "connected" until a sync failed.
2. The banner again promises "they'll catch up automatically", as decided for item 5. The UI test that forbade it was rewritten.
3. The parent path is read from Drive when a watch is created and refreshed at most once a day after a clean scan. Existing watches get it on their next clean scan. It costs one Drive request per parent level, up to 10.
4. Parent names in the Folder detail path open that Drive folder in a new tab.
5. "Exclude folder" sits in the toolbar when a subfolder is open. The board draws no control on a normal folder row. "include" sits on the excluded row, as drawn.
6. Phone hides excluded folders, as drawn, so including one again is desktop-only.
7. Posts already created from Docs in an excluded folder keep syncing, the same as for a single excluded Doc.
8. The watched folder itself cannot be excluded; stopping the watch does that.

## Board 3.8 Folder settings (added 2026-12-03)

The drawer is pixel-identical to the board everywhere outside three approved differences:

| Item | Difference | Decision |
|---|---|---|
| 15 | Sections tagged Next (Organise new posts, Owner) are not built, so the Pause and Stop row sits higher. | Decided in the close-out plan. |
| 16 | One Close button instead of Cancel and Save changes; settings save as they change. | Decided in the close-out plan. |
| 17 | The board draws a placeholder page behind the drawer; the product shows the real Folder detail page dimmed. This is the whole area left of the drawer. | Approved by the owner, 2026-12-03. |

The board source is not in the design-baseline archive. It was read from the design canvas (version `1796306942-08ab`) into `design-baseline/folder-settings/`, which is git-ignored like the other boards, and loads the runtime files from `design-baseline/folder-detail/`.

One cause worth keeping: a second viewport-fixed layer changed the anti-aliasing of the native radio button by one level on four pixels. The panel is therefore positioned inside the fixed overlay instead of being fixed itself.

## Board 3.9 Sources syncing (added 2026-12-03)

Boards 3.9 and 3.1 contradict each other. 3.9 draws a 250px Status column, a percent and detail line and a locked Sync button on the syncing row, and no filter bar or health bar. 3.1 draws a 150px column, a short bar and no Sync button. Owner decision, 2026-12-03: syncing, queued and changed rows follow 3.9; the page chrome stays as 3.1.

| Item | Difference | Decision |
|---|---|---|
| 18 | On boards 3.1 and 3.5 the table now uses 3.9's row design and column widths whenever a syncing or changed row is on screen, so the table area and what sits below it moved. | Approved by the owner, 2026-12-03. The owner confirmed the effect on board 3.5 (its Changed row) separately the same day. |
| 19 | The whole of board 3.9. The product keeps the filter bar and health bar, so every row sits 91px lower than on the board. | Approved by the owner, 2026-12-03. |

Because item 19 covers the whole image, the script's PASS for 3.9 proves nothing. These regions were compared by hand with the 91px offset removed:

| Region | Result |
|---|---|
| Lock tooltip | 0 px differ. |
| Status cells, syncing and queued rows (pill, bar, percent, queued text) | Differ only in the detail line: the board says "Images 46 of 120 · in parts, about 4 min", the product shows the stored step message. |
| Status cell, changed row | Differs only in the last word: the board's Review link is a Sync link. |
| Health counts (Linked Docs, Synced, Syncing, Changed) | 1 px differs, at the card edge. |
| Toast boxes | Same position and size. The text differs (no change summary; "Edit post" instead of "View post"), and the info icon is 16px where the board's is squeezed smaller by a missing `flex: none`. |

Other things 3.9 draws differently from 3.1 that were left as 3.1 has them: row title and meta spacing (2px), action buttons 36px wide instead of 34px, no shadow on Add content, no letter-spacing on the counts, and a shorter schedule line.

## Checks run

- 2026-12-03, dev container: fixtures rebuilt; typecheck, `pnpm lint`, `pnpm lint:js`, `composer lint`, `test-journey-2` (235 checks), `test-journey-3` (183 pass), `test-journey-3-ui` (27 pass, 7 new for syncing rows, the Changed count and toasts), `pnpm build`: all pass.
- 2026-12-03, host: all eleven boards re-captured, then `node scripts/compare-journey-captures.mjs` gives the table above and exits 0.
- Not checked: a real Google account, a real background sync end to end, and either new screen inside a real WordPress admin page.

## Follow-up decisions (2026-12-03)

| Question | Decision |
|---|---|
| Keep the three deliberate matches of board inconsistencies? | Keep. Dropping them would fail boards again and none affects users. |
| Phone has no way to include an excluded folder again. | Accepted for now; desktop only. Revisit if asked for. |
| Should excluding a folder stop sync for posts already created from it? | No change now. A single excluded Doc behaves the same; decide for Docs and folders together as a separate change. |

Review before commit found one defect, fixed: a folder nested inside an excluded folder offered "include" but the click did nothing. Those rows now show plain "Excluded"; the parent is the one to include.

## Unresolved questions

- Should the design be updated so 3.9 and 3.1 agree (filter bar, health bar, row spacing)? Until then 3.9 cannot be gated by the script.
