# Changelog

All notable changes to **Exam-Kraft** are documented in this file.

## [2.1.0] - 2026-12-05
### Added
- **VS Code 3-Pane Workbench UI (`frontend-vscode/`):** Collapsible Left Explorer, Right Context Inspector, Command Palette (`⌘K`), cold-start `"Waking server…"` status indicator, and `useBlocker` dirty-form guard.
- **Session Security:** Backend inactivity timeout + cross-tab token revocation (`SessionActivityJWTAuthentication`), browser `BroadcastChannel`/`storage` multi-tab logout, and `"Unauthorized — Verify your identity"` login banner.
- **Firefox Auto-Login Extension (`firefox-extension/`):** Profile switcher and one-click/automatic login for `@exam-kraft.local` accounts.
- **Vault Recovery & Live Invigilator:** Encrypted vault recovery export/rotation (`/api/v1/organizations/vault-recovery/*`) and live candidate monitor with server-side deadline extension (`/api/v1/examinations/<id>/live-status/`, `/api/v1/attempts/<id>/extend/`).
- **CSV Bulk Import & Practice Mode:** Downloadable CSV template, per-row import validation, and post-exam untimed practice endpoint.
- **Security CI:** Added `.github/workflows/security.yml` (Bandit, `npm audit`, TruffleHog) and `SECURITY.md`.
