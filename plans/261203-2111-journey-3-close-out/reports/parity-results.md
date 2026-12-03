# Journey 3 pixel parity results

Date: 2026-12-03. Gate: zero differing pixels, or owner-approved difference. Status: **2 of 9 boards pass; 7 wait on owner decisions listed below.**

## How it was measured

- `node scripts/capture-journey-boards.mjs` then `node scripts/compare-journey-captures.mjs` (host; needs Google Chrome).
- Fixtures are rebuilt inside the dev container first (`build-journey-3-source-fixtures.mjs`, `build-journey-3-folder-fixtures.mjs`).
- Design board and product fixture are captured by the same headless Chrome 158, same run, DPR 1, en-US, UTC, reduced motion, sRGB.
- Crop per the parity contract: desktop `x=160` onward, phone `y=46` onward. Tolerance: none.
- Raw output: `parity/results.json`, `parity/environment.json`. Images (`baseline/`, `candidate/`, `diff/`) are generated locally and not committed.

## Results

| Board | Slug | Differing px before | Now | Status |
|---|---|---:|---:|---|
| 3.1 Sources | main | 41,427 | 1,846 | needs decision |
| 3.2 Sources empty | sources-empty | — | 0 | PASS |
| 3.3 Sources loading | sources-loading | — | 0 | PASS |
| 3.4 Sources disconnected | sources-disconnected | — | 6,611 | needs decision |
| 3.5 Sources editor | sources-editor | — | 1,013 | needs decision |
| 3.6 Folders | folders | 81,626 | 33,328 | needs decision |
| 3.7 Folder detail | folder-detail | 221,097 | 5,330 | needs decision |
| 7.1 Phone Sources | phone-sources | 13,248 | 12,278 | needs decision |
| 7.2 Phone Folder | phone-folder | 78,185 | 29,155 | needs decision |

"Before" is the first same-browser capture of this phase, where one was recorded.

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

## Checks run (dev container)

typecheck, eslint, `test-journey-2`, `test-journey-3` (168 pass), `test-journey-3-ui` (16 pass), `composer lint`, `pnpm build`: all pass.

## Unresolved questions

1. For items 1–14: approve as-is, or build the missing data (7, 10, 11, 13 need Drive/API work)?
2. Should the compare script read an approved-differences file so the gate can go green once items are approved?
3. Keep or drop the three deliberate matches above?
