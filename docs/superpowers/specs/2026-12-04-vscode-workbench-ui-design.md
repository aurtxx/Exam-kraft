# Exam-Kraft VS Code 3-Pane Workbench UI (`frontend-vscode/`) Design Spec

**Date:** 2026-12-04  
**Scope:** Build a completely separate, standalone frontend application in `frontend-vscode/` that implements a **5-Layer VS Code Light Workbench** (Left Explorer + Center Main Workspace + Right Context Inspector + Top Title/Command Bar + Bottom Status Bar) while preserving **100% of Exam-Kraft's existing Direction B High-Contrast NTA + Material (`cobalt` / `teal` / `indigo`) + High-Contrast (`.hc`) themes and appearance**, and leaving `frontend/` completely untouched.

---

## 1. Goals & Architectural Separation

1. **Zero disruption to `frontend/`:** `frontend/` remains intact as the classic sidebar+workspace build. `frontend-vscode/` is an independent React + Vite + TypeScript + Tailwind + Vitest package connecting to the exact same Django REST backend (`/api/v1/*`, `/media/*`). (Note: WebSockets are not used because `backend/apps/engine/routing.py` has `websocket_urlpatterns = []`.)
2. **Exact Visual & Theme Parity:** Copies `frontend/src/index.css` (including KaTeX CSS import and Tailwind arbitrary-class overrides) and `frontend/tailwind.config.js` (custom `primary`, `navy`, `success`, `danger`, `review`, `warning`, `accent` tokens + `Plus Jakarta Sans` & `JetBrains Mono` fonts) verbatim into `frontend-vscode/`. New workbench chrome uses CSS variables (`--bg-canvas`, `--bg-surface`, `--bg-subtle`, `--bg-command`, `--border-crisp`, `--text-primary`, `--text-muted`, `--accent-primary`, `--accent-soft`, `--status-*`) so `cobalt`, `teal`, `indigo`, and `html.hc` apply uniformly.
3. **Layer-by-Layer Construction Solving Daily-Life Frontend Issues:**
   - **Issue 1 — Laptop crowding (`1280px–1366px`):** Both Left Explorer (`220px`) and Right Inspector (`320px`) are independently collapsible with keyboard shortcuts (`Cmd/Ctrl+B` for Left, `Cmd/Ctrl+J` for Right) and `localStorage` persistence (`examkraft_vs_left_open`, `examkraft_vs_right_open`). At `1024px–1279px`, Left Explorer defaults to open and Right Inspector defaults to closed (auto-opening when an item is explicitly inspected, or toggled via `Cmd/Ctrl+J`). At `>= 1280px`, both default to open.
   - **Issue 2 — Mobile & tablet (`< 1024px`):** Left Explorer (`< 1024px`) and Right Inspector (`< 1280px`) collapse into slide-over drawers triggered from header toggle buttons, preventing horizontal overflow or crushed main content.
   - **Issue 3 — Cold-start / slow-network UX (Render free tier 10–30s wake):** A global request-latency tracker (`subscribeNetworkStatus` in `src/services/api.ts`) monitors in-flight `apiClient` requests (plus token-refresh calls):
     - `offline`: `navigator.onLine === false` or network-level `ERR_NETWORK` with no response.
     - `waking`: any tracked request has been in flight `>= 2500ms`.
     - `connected`: all requests complete and `navigator.onLine === true`.
     When `waking`, the Top Bar & Bottom Status Bar display `"Waking server…"` (`--status-warning`). Submit buttons use local `isSubmitting` state to disable duplicate clicks.
   - **Issue 4 — Unsaved work & filter loss:** `frontend-vscode/src/App.tsx` uses React Router v6 `createBrowserRouter` + `RouterProvider` so `useBlocker` intercepts route navigation whenever `WorkbenchContext.isDirty` is `true`, alongside `window.beforeunload` for tab closes and an explicit `confirmIfDirty()` helper for intra-page row switching (e.g., switching the selected question in `QuestionBankPage` while editing). Search queries, density (`examkraft_qbank_density`), and page size (`examkraft_qbank_page_size`) persist in `localStorage`.
   - **Issue 5 — CBT Exam Focus:** Student CBT Exam Room (`/student/exam/:id/test` and `/online-exams/:id/test`) bypasses `<WorkbenchShell />` and renders the distraction-free **2-pane CBT layout** (`ExamCBTPage.tsx`: Center Question Canvas + Right Question Palette + `#0F172A` top alert bar) so students cannot accidentally navigate away during a live test.

---

## 2. Exact Route Table & Shell Scope

| Role | Routes | Shell |
| :--- | :--- | :--- |
| Public | `/login`, `/403`, `/404`, `/` (role redirect) | None |
| Student (`STUDENT`) | `/student`, `/student/results`, `/student/exam/:id/lobby`, `/student/exam/:id/finish`, `/student/attempts/:id/report`, `/online-exams/:id` | `<WorkbenchShell />` |
| Student CBT Live | `/student/exam/:id/test`, `/online-exams/:id/test` | Standalone 2-pane `ExamCBTPage` |
| Teacher (`FACULTY`) | `/teacher`, `/teacher/question-bank` | `<WorkbenchShell />` |
| Admin (`SUPERADMIN`, `ORG_ADMIN`) | `/admin-portal`, `/admin-portal/exams`, `/admin-portal/question-bank`, `/admin-portal/students`, `/admin-portal/batches`, `/admin-portal/centers`, `/admin-portal/faculty`, `/admin-portal/notices`, `/admin-portal/settings`, `/admin-portal/exams/:id/analytics`, `/admin-portal/attempts/:id/report`, plus `/staff*` redirects | `<WorkbenchShell />` |

---

## 3. The 5-Layer Workbench Architecture

Every route wrapped in `<WorkbenchShell />` (`frontend-vscode/src/components/workbench/WorkbenchShell.tsx`) renders 5 explicit layers:

1. **Layer 1 — Top Command / Title Bar (`44px`, `--bg-command` `#0F172A`):**
   - Left: Pane toggle buttons (`Toggle Explorer`, `Toggle Inspector`), Exam-Kraft brand mark + active portal badge (`Admin` / `Teacher` / `Student`).
   - Center: Quick-Jump Command Trigger (`⌘K` / `Ctrl+K`) opening a keyboard-navigable palette over static role routes, theme switches (`cobalt`/`teal`/`indigo`/`hc`), and pane toggles.
   - Right: Live network/cold-start pill (`Waking server…` / `Offline` when triggered), Material Theme switcher (`cobalt` / `teal` / `indigo`) + High-Contrast (`HC`) toggle (`ezexam_material_theme`, `ezexam_high_contrast`), current user badge, and Sign Out button.

2. **Layer 2 — Left Explorer Pane (`220px` on `>= 1024px`, drawer on `< 1024px`):**
   - **Section 1: Workspace Tree (role-scoped, exact routes):**
     - **Admin:** `Overview`, `Exams`, `Question Bank`, `Students`, `Batches`, `Centers`, `Faculty`, `Notices`, `Settings`.
     - **Teacher:** `Overview` (`/teacher`), `Question Bank` (`/teacher/question-bank`).
     - **Student:** `My Exams` (`/student`), `Results History` (`/student/results` backed by `GET /api/v1/analytics/results/`).
   - **Section 2: Active Context Outline / Quick Filters:** Pages register lightweight client-side filter nodes into `WorkbenchContext` (e.g., Question Bank filters loaded questions by subject/question_type/difficulty; Exams list filters Draft vs Published).

3. **Layer 3 — Center Main Workspace (`flex-1 min-w-0`, `--bg-canvas` `#F1F5F9`):**
   - **Breadcrumb + Utility Bar (`36px`):** Displays current route breadcrumb + right-aligned slot for page utilities (search, `Compact`/`Relaxed` density, `10/20/50` page size).
   - **Scrollable Content Surface:** Hosts the active route `<Outlet />` cleanly without horizontal overflow.

4. **Layer 4 — Right Context Inspector Pane (`320px` on `>= 1280px`, drawer on `< 1280px`):**
   - Driven by `WorkbenchContext` (`inspectorTitle`, `inspectorContent`, `isDirty`):
     - **Question Bank:** Clicking any question row opens its **Live LaTeX/Math Preview + Answer Key + Edit/Add-to-Exam Inspector** in the Right Pane without blocking modals.
     - **Exams / Teacher / Admin:** Shows selected item summary, **Capture Helper / Vault Unlock Status**, or **System Health & Redis Cache telemetry** (`/core/system-status/`, `/core/cache/flush/`).
     - **Default (no selection):** Displays contextual keyboard shortcuts (`⌘B`, `⌘J`, `⌘K`), active theme summary, and quick actions.

5. **Layer 5 — Bottom Status Bar (`26px`, `--bg-command` `#0F172A`):**
   - Left: API Connection / Cold-Start status (`Connected` green dot / `Waking server…` amber dot / `Offline` red dot) + active role & route path.
   - Right: Dirty-state indicator (`Unsaved changes` badge when `isDirty` is true), active Theme (`cobalt`/`teal`/`indigo` + `HC`), and shortcut hints (`⌘B` Explorer · `⌘J` Inspector · `⌘K` Command).

---

## 4. Shared Data, Crypto & Security Parity

`frontend-vscode/` preserves all verified contracts from `frontend/src/`:
- `src/services/api.ts`: `normalizeApiBaseUrl` (`.onrender.com`), `prepareRequestHeaders` (`FormData`-safe), JWT Bearer + `X-Tenant-ID`, refresh-token queue, plus `subscribeNetworkStatus`.
- `src/services/analyticsApi.ts`, `src/services/studentExamApi.ts`, `src/types/index.ts`: Exact REST types & endpoints (plus `getStudentResults()` for `/api/v1/analytics/results/`).
- `src/pages/Login.tsx`: Preserves `username.trim()` and `password.trim()` whitespace slicing, plus explicit `429 Too Many Requests` / `Retry-After` rate-limit feedback.
- `src/utils/examCryptoCache.ts`, `src/utils/offlineResponseQueue.ts`, `src/utils/examClock.ts`, `src/utils/analyticTags.ts`, `src/hooks/useExamSyncManager.ts`: Full encrypted CBT cache, offline queue, jittered backoff (`computeJitteredBackoffMs`), and `src/pages/student/ExamCBTPage.tsx`.
- `src/components/MathRenderer.tsx`: KaTeX rendering for stems, options, and Inspector previews.

---

## 5. Verification Plan

1. **Test Setup (`frontend-vscode/package.json`):** Install `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, and `jsdom` in `devDependencies`.
2. **Unit & Component Tests:**
   - `WorkbenchShell`: Left/Right collapse & `localStorage` persistence, `<1024px` drawer toggles, `⌘K` command palette navigation, dirty-state navigation blocking, and `"Waking server…"` / `"Offline"` status bar transitions.
   - Core parity tests: `api.ts` (`prepareRequestHeaders`, `normalizeApiBaseUrl`, `subscribeNetworkStatus`), `ThemeContext` (`cobalt`/`teal`/`indigo`/`.hc`), `Login.tsx` trimming + `429` handling, and `QuestionBankPage` inspector selection + persistence.
3. **Typecheck & Build:** `npx tsc --noEmit` (0 errors) and `npm run build` (`frontend-vscode/dist/`).
