---
phase: 1
title: "Branch and commit"
status: pending
priority: P1
effort: "2-3h"
dependencies: []
---

# Phase 1: Branch and commit

## Goal

Move the uncommitted Journey 3 work off `main` onto `feat/journey-3-daily-work-ui` in focused, reviewable commits.

## Context

`git status --short` lists 67 paths: 41 modified files (4,346 insertions, 1,371 deletions) and about 26 untracked files, including `plans/261011-0123-journey-3-daily-work-ui/` and `plans/journals/`. The last commit is `62673c1`.

## Tasks

- [ ] `git checkout -b feat/journey-3-daily-work-ui` from the current working tree.
- [ ] Run the full check list below before committing. Fix any failure at its cause.
- [ ] Review `git diff` per group, then commit in this order, with conventional messages and no AI references:
  1. `feat(sync)`: `src/Sync/*`, `src/Google/DriveFolderInventory.php`, `src/Auth/GoogleConnectionDirectory.php`.
  2. `feat(rest)`: `src/Rest/*`, `src/Admin/AdminPage.php`, `resources/js/admin/api/*`.
  3. `feat(sources)`: `resources/js/admin/features/sources/*`, `app/sources-app.tsx`, `app/use-sources-app.ts`, `shared/ui/admin-shell.tsx`, `css/components/journey-sources.css`, `admin-shell.css`, `sources-entry.css`.
  4. `feat(folders)`: `resources/js/admin/features/folder-watches/*`, `app/folders-app.tsx`, `css/components/journey-folders.css`, `folders-entry.css`.
  5. `test`: `tests/journey-3-*`, `scripts/test-journey-3*.mjs`, `scripts/build-journey-3-*-fixtures.mjs`, `eslint.config.js`.
  6. `docs`: `README.md`, `docs/design-guidelines.md`, `docs/system-architecture.md`, `plans/261011-0123-journey-3-daily-work-ui/`, `plans/journals/`, `.gitignore`.
- [ ] Confirm no secrets, `.env` files or `.rig/` job output are staged.
- [ ] Push the branch and open a draft PR against `main`.

## Acceptance

- `git status` is clean on the feature branch and `main` matches `origin/main`.
- Each commit builds on its own (`pnpm typecheck` at minimum).

## Verification

```sh
P=/var/www/html/wp-content/plugins/brasth-document-sync-for-google-docs
C=docsync-wp-devcontainer-wordpress-1
docker exec -w $P $C node scripts/test-journey-2.mjs
docker exec -w $P $C node scripts/test-journey-3.mjs
docker exec -w $P $C node scripts/test-journey-3-ui.mjs
docker exec -w $P $C pnpm lint
docker exec -w $P $C pnpm typecheck
docker exec -w $P $C pnpm build
docker exec -w $P $C composer lint
```
