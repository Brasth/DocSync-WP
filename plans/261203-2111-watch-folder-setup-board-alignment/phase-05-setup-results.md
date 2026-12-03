---
phase: 5
title: "Setup results (boards 1.6, 1.7)"
status: pending
priority: P2
effort: "3-5h"
dependencies: [1]
---

# Phase 5: Setup results

## Goal

Align the Google sign-in error and setup-done screens with their boards.

## Files

- Modify: `features/google-setup/oauth-connect-error-panel.tsx`, `oauth-connect-error.ts`, `features/activation/activation-result.tsx`, `folder-activation-result.tsx`, `features/google-setup/telemetry-consent-panel.tsx`, `resources/css/components/setup-journey.css`.

## Tasks

- [ ] 1.6: the card names the one thing to fix for the returned error code, shows the exact redirect URI with a copy button where relevant, and lists the other known reasons in a disclosure. Map every code in `src/Auth/OAuthConnectError.php`; unknown codes get the generic entry.
- [ ] 1.7 success: completed three-step rail with real values, "Your synced draft is ready" card with the draft's real title, type, status and schedule, Open draft (primary) and Go to Sources.
- [ ] 1.7 "Worth doing next": Watch a client folder (opens the new dialog), Invite editors, Check Sync health.
- [ ] 1.7 diagnostics opt-in: "No thanks" and "Share anonymously", default off, with the Privacy policy link and the "Change it any time" line. Uses the existing settings field.
- [ ] 1.7 other outcomes: queued and failed variants with Retry and "What to do".
- [ ] Show only facts the plugin has. Omit sync duration, word and image counts unless stored.

## Acceptance

- Boards 1.6 and 1.7 pass the pixel parity gate.
- Diagnostics stays off until the user chooses to share.
