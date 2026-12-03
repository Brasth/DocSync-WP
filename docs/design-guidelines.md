# Brasth Admin Design Guidelines

Last updated: 2026-10-11

## Purpose

Use this guide for Brasth Document Sync admin UI work. The product direction is premium utilitarian WordPress admin: compact, trustworthy, fast to scan, and polished without marketing-style decoration.

## Brand Direction

- Industrial and utilitarian, with Brasth warmth from restrained teal accents.
- Prefer clear task hierarchy over ornament.
- Keep the WordPress admin context visible. Do not build landing-page heroes, decorative card stacks, gradient backgrounds, or nested cards for admin workflows.
- Product identity should appear through the Brasth mark, navy/blue/teal roles, precise spacing, and consistent states.

## Tokens

- Navy is for identity and strong anchors.
- Blue is for primary actions, progress, and information.
- Teal is for selected, connected, and complete workflow states.
- Warning, error, success, info, syncing, and skipped states must use semantic tokens, not ad hoc colors.
- Surface roles:
  - Page background: quiet off-white green-gray.
  - Card background: white.
  - Raised surface: dialogs, toasts, command consoles.
  - Subtle surface: filters, empty panels, disclosure bodies, status blocks.
- Radius follows the Layout rule below. The `--docsync-radius-sm` (6px), `--docsync-radius-md` (8px), and `--docsync-radius-pill` (999px) tokens hold the older values and are being retired; do not use them on new screens.
- Use `--docsync-motion-fast`, `--docsync-motion-normal`, and `--docsync-motion-ease` for CSS motion.

## Typography

- Use the WordPress/system admin stack; do not load webfonts.
- Headings should be balanced and compact. Avoid hero-scale type inside panels.
- Body copy should wrap cleanly and stay short. Put procedural detail in disclosures.
- Use tabular numbers for counts, progress, dates, and summary metrics.
- Use uppercase/kicker labels sparingly for orientation, not decoration.

## Layout

- Use a 16px rhythm for page sections and 12px rhythm inside compact panels.
- Radius: controls and pills 4px, cards and dialogs 6px, progress and health bars 2px.
- The daily-work screens (`journey-sources.css`, `journey-folders.css`, `journey-folder-settings-drawer.css`) follow that rule. These stylesheets still use the older radius tokens: Setup (`setup-panel.css`, `setup-settings.css`), Sync Activity (`sync-logs.css`), the Doc source modal and Drive browser (`doc-source-modal*.css`, `doc-source-tabs.css`, `drive-browser*.css`, `advanced-source.css`), the post sync box (`post-sync-box.css`), and the shared layer (`base.css`, `primitives.css`, `admin-shell.css`, and the older `sources-table.css` and `folder-watches.css`).
- Use solid colours only; no gradients on surfaces or controls.
- One heading per card, with at most one sentence under it.
- Do not put cards inside cards. Use sections, disclosure rows, or subtle surfaces inside panels.
- Tables should preserve hierarchy: primary entity first, supporting metadata second, status/progress third, actions last.
- Command rows should start with search or the main filter, then narrow filters, with actions on the right on desktop and stacked on mobile.
- On mobile, primary task content should come before secondary progress rails or account/sidebar panels.

## Components

- Buttons keep WordPress button classes and use `AdminButton` for React surfaces.
- Primary buttons are reserved for the next or main action. Secondary buttons are for inspection, refresh, and navigation.
- Destructive actions require confirmation and must be visually subordinate until the confirmation dialog.
- Cards are for one coherent workflow or repeated records. Use ring/shadow tokens for depth.
- Tables use sticky headers only inside scroll containers and must have hover, selected, error, and warning row states.
- Pills must include a dot, status-specific color, and reduced-motion behavior for active states.
- Progress bars use tabular percent labels and should appear only for active sync states.
- Skeletons and loading states should keep layout stable.
- Empty states must distinguish no data, filtered empty, loading, and recovery paths.
- Notices and toasts use semantic colors, visible action areas, and reduced-motion progress.
- Row actions stay visible as icon buttons. Hover may add emphasis, but never hide an action until hover, and never remove an action that is temporarily unavailable: lock it and say why.

## Modal And Drive Browser

- The Doc Source modal is one workflow: choose source, confirm document, choose output type when needed, choose layout, attach.
- Header order: product label, action title, concise risk statement.
- Browse, URL, and File ID modes use tabs with clear active and focus states.
- Drive toolbar order: location, search, search action, refresh, clear search.
- Breadcrumbs must wrap without pushing primary controls off screen.
- Selected Drive docs need a strong row rail and a confirmation panel before footer actions.
- Disabled/download-blocked docs must explain why inline.
- Footer primary action stays rightmost.
- Output type radio cards must make WordPress Blocks vs Elementor Layout obvious without adding a separate wizard step.
- Legacy Elementor upgrade notices should be visible but not alarmist; offer Feature Block, Hero Page, and keep-legacy actions.

## Setup Workspace

- Journey 1 follows Google OAuth client -> Your Google account -> First Doc. Account readiness alone does not complete onboarding. Derive completion from retained successful source history or an imported folder member.
- Keep Setup administrator-only. Site credentials, defaults, telemetry and the operator connection directory remain outside operator-facing Sources guidance.
- Match the administrator onboarding artboards: credential card, personal account card, Doc/folder choice, then full-width maintenance without the rail. The first-source cards put a single Doc before the folder option. Maintenance adds General and Sync health subnavigation; Notifications is a disabled future tab.
- Setup uses a white masthead, teal tab underline, `#f0f0f1` background, navy current-step marker and blue primary controls. Controls use 4px corners and cards 6px. The scoped implementation owns its measurements in `resources/css/components/setup-journey.css`; do not change other screens’ tokens to achieve this design. `setup-health.css` owns the health layout: an 1180px container, flexible main card and 320px aside with 20px gaps, 24px status icons, 36px header/help buttons and 32px row actions. Stack cards below 900px and row actions below 600px. Show actual data and unknown states rather than prototype sample values.
- Keep one heading per card with no kicker. Put detailed Google troubleshooting in a disclosure and describe actual scope, token storage and verification behavior accurately.
- Use actual client/date/account identity and saved defaults, including default-off diagnostics. Never copy prototype example data into production state.
- Retain the permitted target-type selector and existing Doc/folder modal, polling, recovery, and destructive confirmations.
- Guard unsaved credentials/defaults before internal navigation and browser unload. A blank secret keeps the saved secret; JSON import only fills local fields.
- At narrow widths, show the compact three-step rail before the task and stack fields/cards. All controls, disclosures and Radix dialogs remain keyboard accessible.
- Clear OAuth confirmation requires the exact lowercase `clear`, retains typed text on failure, and keeps imported WordPress content. Tab changes reuse the unsaved-defaults guard.
- Skip opens Sources without marking activation complete. Pending maintenance must retain a route back to the first import.

## Sources, Folders, And Logs

- Sources is the post-activation daily workspace and the capability-safe continuation surface for operators who cannot access Setup.
- Daily shell tabs are Sources, Folders, and Activity. Administrators also see Settings. Operators without Setup see **My account**, which is the Sources route with `view=account`. Keep that panel operator-safe: connect, disconnect, and reconnect only. Do not expose Setup credentials, site defaults, telemetry, or cross-user tokens there.
- Show one role-safe next responsibility from site readiness, personal account state, and accessible-source state. Never expose site credentials, cross-user identity beyond owner-safe labels, telemetry, or raw upstream errors in this guidance.
- Health summary shows Linked Docs, exact **Synced** display-state count, Syncing, and Needs attention. Keep the older `healthy` meaning (synced or skipped with a retained successful timestamp) for assistive copy. Mark capped totals with `+`. Do not invent schedule catch-up times, disconnect clocks, or prototype Synced arithmetic that conflicts with the API (fixtures keep the truthful Synced count).
- Filter chips are All, Needs attention, Syncing, and Synced. When one-time imports exist, mixed and one-time views show a Content type control. A closed Google-only view hides that extra select and attaches the accessible content-type menu to the current health chip.
- Editors without Setup use **My Docs** and read-only **Everyone's** ownership chips. Everyone's shows WordPress-permitted rows owned by others without sync or destructive controls.
- Status pills use the seven display states (`Synced`, `Syncing`, `Changed`, `Error`, `Linked`, `Paused`, `Excluded`) with safe reason copy. Keep stored `syncStatus` separate. Reconnect banners target the current user's reconnect-required rows only; a valid refresh token after access expiry is still connected.
- Sources rows show target title, Google/provenance identity, status/progress, last sync, then role-appropriate actions. Read-only Everyone's rows show an owner note instead of sync menus.
- Folders is the watch management surface. Prefer compact watch rows, per-watch settings that autosave, and busy/read-only locks for non-owners. Inventory selection covers loaded IDs only; never imply select-all over unloaded or capped pages. Selected actions batch up to 50 IDs and report partial outcomes honestly. Stop-watch copy must distinguish keep (drop folder association/watch interval; preserve Google link, owner, post overrides, site interval possibly off) from detach (remove Google link/schedule association; preserve posts, media, revisions).
- Folder settings open in a right-side drawer (full width at 600px and below), from **Manage Docs & settings** in the Folders list menu or the phone Settings button. Settings still autosave: the footer reads "Applies from the next scan." with one Close button, and there is no Cancel or Save. A failed save puts the previous value back and shows the error inside the drawer. Non-owners see the drawer read-only, without Pause or Stop.
- A sync that WordPress has accepted but not started shows a **Queued** pill (display state stays `Syncing`, from `syncStep` `queued`) and says what it is waiting for. A running sync shows a blue row rail, a 6px bar with a tabular percent, and the stored step message. Show no page count, time estimate, or change summary: the plugin does not have them.
- While a row is queued or syncing, Sync now and the menu items that change the link (Change Google Doc, Detach) stay visible but locked, with "Locked while this sync runs. It finishes on its own; no need to stay." as the tooltip or title.
- A Changed row says when the Doc was edited (`remoteModifiedTime`) and offers Sync. The health card shows **Changed** as its fourth count only when nothing needs attention and at least one Doc has changed; otherwise it stays Needs attention.
- The table uses a wider Status column (250px) whenever a syncing or changed row is on screen, so the detail line fits.
- Syncs started from Sources report their result in corner toasts: success, failure (with the content-safety sentence and a Details link, never raw error text), and a one-time "syncs in parts" note for large Docs. Toasts stay until dismissed, show at most three, do not animate, and are announced through `@wordpress/a11y`.
- First-source success must offer **Open draft** as primary and Sources as secondary. Failure copy must state content safety, likely recovery owner, and one retry/recovery action.
- Do not redesign Activity, Setup, Add Content, import, or the post metabox under this daily-work surface.
- Logs filters use a simple default row and advanced filters in a disclosure.
- Log summaries appear only when entries exist and use tabular numbers.
- Warning/error log rows use a left rail plus hover tint.
- Auto-refresh is an accessible switch with a reduced-motion indicator.
- Typography stays on the WordPress/system admin stack. Do not load webfonts for these boards.

## Post Sync Surfaces

- Metabox action order: Link or Change source, Sync now, Detach.
- Busy and disabled copy should be visible near the action.
- List-table actions must keep a native WordPress footprint.
- Toasts should be concise, semantic, and actionable.

## Feedback Issue Dialog

- Entry label is **Create issue**. Dialog title is **Create public GitHub issue**.
- Lead with a public-publication warning callout, then disclose that plugin/WordPress/PHP versions are attached and that site URL/user identity are not.
- Use field-level validation with `aria-invalid` / `aria-describedby`, character counters with tabular numerals, and type-specific detail placeholders.
- Portaled dialog CSS must define its own token theme and include feedback dialog selectors in shared button/focus rules.
- Constrain height with viewport-relative `max-height`, scroll the body, keep the footer reachable, and confirm before discarding a dirty draft.
- Success shows the issue number, primary **View GitHub issue**, secondary **Done**.

## Add Content

The add-content dialog is the document path inside the existing Doc Source modal. Folder watch keeps its own confirm flow. Styles live in `resources/css/components/journey-add-content.css`, imported with the source-modal stylesheet. Use the existing admin tokens. Do not add a separate color scale for this dialog.

Six screens are implemented and call live data: connect a Google account, choose Google Docs, upload files, preview and commit, review a PowerPoint deck, and link existing posts. Treat a measured artboard diff as future evidence. This guide does not record one.

- Connect copy describes read-only Drive access. The Drive file opt-in is a separate explicit choice, used for the import folder, Word and PowerPoint conversion, and a Doc created from a post.
- The Google Docs screen supports location, search, owner, and linked filters, multi-select, and pasted URLs or file IDs. Selected rows need a visible selected state before the footer action.
- Upload accepts DOCX, PPTX, and PDF, at most 20 files, each at most 25 MB or the lower host limit. Show per-file progress and per-file errors. Hide the upload entry when the server bootstrap `canUploadFiles` is false. On an existing post, offer Google attach only.
- Preview is lossy. Number every warning, and use the same numbers on the slide navigator, the preview, the caption, and the committed draft. An unsupported PowerPoint object keeps a private thumbnail plus its warning number. A changed preview blocks commit until the file is reviewed again.
- The deck screen shows a real thumbnail for each slide. Copy states that a PowerPoint import is one-time.
- PDF page images load PDF.js only when that panel needs them, from the plugin's `build/` files. A scanned or encrypted PDF fails with an inline reason. There is no OCR action in this dialog.
- Link existing posts shows compare, manual choice, and attach. Commit copy must say the post body stays unchanged until a later sync. Preselect only a unique exact title or a unique exact leading-token match, and only when the folder inventory finished. A truncated inventory shows the warning and leaves the choice manual.
- Commit results are per file or per pair. Upload commits create drafts. Keep-synced Word names the retained Doc in My Drive / Imported from WordPress. One-time Word, PowerPoint, and PDF name the one-time result.
- Private upload state expires in 24 hours. Discard and expiry copy should say the private bytes are removed and Google files the plugin created are trashed. The user's original Docs stay in Drive.
- URL state for view, session, and job must survive the OAuth round trip and land on the same screen.

`pdfjs-dist` 5.6.205 is the PDF preview runtime. It is not a dependency of the other admin screens.

## Motion And Accessibility

- Use CSS-only micro-interactions, 150-250ms.
- Do not use `transition: all`.
- Always support `prefers-reduced-motion`.
- Focus states must be visible on buttons, tabs, breadcrumbs, filters, row actions, dialog controls, and switches.
- Target 40-44px hit areas where practical inside WordPress admin density.
- Modals, tabs, tables, and switches must remain keyboard-safe and screen-reader understandable.

## Design Lab Process

- Use targeted design labs only when a surface needs comparison before implementation.
- Produce five variants: information hierarchy, layout model, density variation, interaction model, expressive Brasth direction.
- Use existing tokens and WordPress admin constraints.
- Include feedback overlay if creating a runnable lab.
- Do not start a long-running dev server from the agent.
- Delete `.claude-design/` and temporary lab routes/files after finalizing.

## Current Decisions

- No new runtime dependencies for admin polish.
- No GSAP in plugin admin.
- Keep Radix Dialog/Tabs for complex modal/tab behavior.
- Keep Vite screen-specific bundles and lazy Drive browser/modal styles. PDF.js stays in the separate `pdf-renderer` bundle.
- Keep standalone image output editor-native when possible so users can select and edit images normally in Gutenberg.
- Preserve REST, settings, post meta, and Vite entry contracts.
