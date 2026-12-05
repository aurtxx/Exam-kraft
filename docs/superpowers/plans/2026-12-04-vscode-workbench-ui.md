# Exam-Kraft VS Code 3-Pane Workbench (`frontend-vscode/`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a completely separate VS Code-style 5-layer / 3-pane Workbench UI in `frontend-vscode/` preserving Exam-Kraft's exact Direction B + Material (`cobalt`/`teal`/`indigo`) + High-Contrast (`.hc`) appearance while leaving `frontend/` untouched.

**Architecture:** `frontend-vscode/` is a standalone React 18 + Vite + TypeScript + Tailwind package on dev port `5174` talking to the existing Django REST backend (`/api/v1/*`, `/media/*`). It uses `createBrowserRouter` for React Router v6 `useBlocker` dirty-state protection, a `WorkbenchContext` controlling collapsible Left Explorer + Right Context Inspector panes and client-side quick filters, and a global API latency tracker (`subscribeNetworkStatus`) driving Top & Bottom Bar cold-start indicators. Student live CBT (`/student/exam/:id/test`, `/online-exams/:id/test`) bypasses the workbench into a distraction-free 2-pane mode.

**Tech Stack:** React 18, TypeScript 5.7, Vite 6, React Router DOM 6.28 (`createBrowserRouter`), Tailwind CSS 3.4, Axios, KaTeX, Lucide React, Vitest + React Testing Library + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-04-vscode-workbench-ui-design.md`

## Global Constraints

- Do NOT modify any file inside `frontend/` or `backend/`. All new application code lives in `frontend-vscode/`.
- Reuse `frontend/src/index.css` and `frontend/tailwind.config.js` tokens verbatim (`cobalt`, `teal`, `indigo`, `html.hc`, `Plus Jakarta Sans`, `JetBrains Mono`, `--bg-canvas`, `--bg-surface`, `--bg-subtle`, `--bg-command`, `--border-crisp`, `--text-primary`, `--text-muted`, `--accent-*`, `--status-*`).
- Preserve all backend API, FormData, `.onrender.com` host normalization, credential trimming (`username.trim()`, `password.trim()`), AES-GCM CBT caching, and KaTeX contracts.
- Never add WebSocket (`/ws/*`) code; backend disables WebSockets.
- Every task must pass `npm test`, `npm run typecheck`, and `npm run build` inside `frontend-vscode/`.

## Review Focus

1. **Cold-start timer leak / stuck `"Waking server…"` pill:** A request that fails or aborts must clear its active request timer so the status bar returns to `connected` or `offline`.
2. **React Router `useBlocker` with dirty forms:** Switching routes OR switching the selected question row in `QuestionBankPage` while `isDirty` is `true` must prompt before discarding edits.
3. **Responsive breakpoints (`<1024px`, `1024px–1279px`, `>=1280px`):** Panes must never cause horizontal overflow on narrow viewports or trap focus behind closed drawers.
4. **Student CBT isolation:** Live test routes (`/student/exam/:id/test`, `/online-exams/:id/test`) must NOT render `<WorkbenchShell />` navigation or `⌘K` palette.
5. **Login `429` rate limit & whitespace trimming:** Leading/trailing spaces in username/password are trimmed, and `429` throttle errors render a clear retry message instead of a generic crash.

---

### Task 1: Scaffold `frontend-vscode/`, Theme Tokens, and Network-Aware API Layer

**Files:**
- Create: `frontend-vscode/package.json`, `frontend-vscode/vite.config.ts`, `frontend-vscode/tsconfig.json`, `frontend-vscode/tsconfig.node.json`, `frontend-vscode/postcss.config.js`, `frontend-vscode/tailwind.config.js`, `frontend-vscode/index.html`, `frontend-vscode/src/index.css`, `frontend-vscode/src/vite-env.d.ts`
- Create (copied & adapted from `frontend/src/`): `frontend-vscode/src/types/index.ts`, `frontend-vscode/src/context/ThemeContext.tsx`, `frontend-vscode/src/context/AuthContext.tsx`, `frontend-vscode/src/components/MathRenderer.tsx`, `frontend-vscode/src/utils/analyticTags.ts`, `frontend-vscode/src/utils/examClock.ts`, `frontend-vscode/src/utils/examCryptoCache.ts`, `frontend-vscode/src/utils/offlineResponseQueue.ts`, `frontend-vscode/src/hooks/useExamSyncManager.ts`, `frontend-vscode/src/hooks/useFocusTrap.ts`, `frontend-vscode/src/services/studentExamApi.ts`
- Create (enhanced): `frontend-vscode/src/services/api.ts`, `frontend-vscode/src/services/analyticsApi.ts`
- Test: `frontend-vscode/src/services/__tests__/api.test.ts`, `frontend-vscode/src/utils/__tests__/syncBackoffAndTheme.test.ts`

- [ ] **Step 1: Scaffold config files and install dependencies**
  Copy `tailwind.config.js`, `postcss.config.js`, `tsconfig.json`, `tsconfig.node.json`, `index.html`, and `src/index.css` from `frontend/` into `frontend-vscode/`. Create `frontend-vscode/package.json` with `"name": "exam-kraft-frontend-vscode"`, `"test": "vitest run"`, and add `"@testing-library/jest-dom": "^6.6.3"`, `"@testing-library/react": "^16.1.0"`, `"jsdom": "^25.0.1"` to `devDependencies`. Create `frontend-vscode/vite.config.ts` on port `5174` proxying `/api` and `/media` to `http://127.0.0.1:8000` (without `/ws`), and configure `test: { environment: 'jsdom', globals: true }`. Run `npm install` in `frontend-vscode/`.

- [ ] **Step 2: Write failing tests for `api.ts` network status tracker and `ThemeContext`**
  Create `frontend-vscode/src/services/__tests__/api.test.ts` testing:
  1. `prepareRequestHeaders` strips `Content-Type` for `FormData` and injects `Authorization` + `X-Tenant-ID`.
  2. `normalizeApiBaseUrl` upgrades `.onrender.com` bare hostnames to `https://.../api/v1`.
  3. `subscribeNetworkStatus` emits `'waking'` when an `apiClient` request stays in flight `>= 2500ms`, and returns to `'connected'` when it settles (or `'offline'` on `ERR_NETWORK` / `navigator.onLine === false`).
  Run `cd frontend-vscode && npm test` and verify `subscribeNetworkStatus` fails because it's not implemented yet.

- [ ] **Step 3: Port core utils/types/contexts and implement `api.ts` + `analyticsApi.ts`**
  Copy `types/index.ts`, `ThemeContext.tsx`, `AuthContext.tsx`, `MathRenderer.tsx`, `utils/*`, `hooks/*`, and `studentExamApi.ts` from `frontend/src/` into `frontend-vscode/src/`.
  In `frontend-vscode/src/services/api.ts`, implement `NetworkState = 'connected' | 'waking' | 'offline'`, `subscribeNetworkStatus(listener)`, and axios request/response interceptors that track in-flight request IDs with a `2500ms` timer (clearing timers cleanly in both fulfilled and rejected branches).
  In `frontend-vscode/src/services/analyticsApi.ts`, add `getStudentResults()` calling `GET /analytics/results/`.

- [ ] **Step 4: Run tests, typecheck, and commit Task 1**
  Run `cd frontend-vscode && npm test && npm run typecheck`. Commit `frontend-vscode/` scaffold + core services.

---

### Task 2: Build 5-Layer VS Code Workbench Shell & `WorkbenchContext`

**Files:**
- Create: `frontend-vscode/src/context/WorkbenchContext.tsx`
- Create: `frontend-vscode/src/components/workbench/WorkbenchShell.tsx`
- Create: `frontend-vscode/src/components/workbench/TopCommandBar.tsx`
- Create: `frontend-vscode/src/components/workbench/LeftExplorer.tsx`
- Create: `frontend-vscode/src/components/workbench/RightInspector.tsx`
- Create: `frontend-vscode/src/components/workbench/BottomStatusBar.tsx`
- Create: `frontend-vscode/src/components/workbench/CommandPalette.tsx`
- Test: `frontend-vscode/src/components/workbench/__tests__/WorkbenchShell.test.tsx`

- [ ] **Step 1: Write failing tests for `WorkbenchShell`**
  Test:
  1. Renders all 5 layers (TopCommandBar, LeftExplorer, Center Workspace, RightInspector, BottomStatusBar) with role-appropriate Workspace Tree links (`Admin` vs `Teacher` vs `Student`).
  2. Toggling Explorer (`Cmd/Ctrl+B` or button) and Inspector (`Cmd/Ctrl+J` or button) updates state and persists to `localStorage` (`examkraft_vs_left_open`, `examkraft_vs_right_open`).
  3. Opening `CommandPalette` (`Cmd/Ctrl+K`) filters actions and navigates to selected route.
  4. Displays `"Waking server…"` in Top/Bottom bars when `networkState === 'waking'`.
  5. `confirmIfDirty()` prompts `window.confirm` when `isDirty` is `true` and aborts callback when cancelled.

- [ ] **Step 2: Implement `WorkbenchContext` and the 5 workbench components**
  - `WorkbenchContext.tsx`: manages `leftOpen`, `rightOpen`, `isMobile`, `paletteOpen`, `isDirty`, `breadcrumb`, `utilityActions`, `explorerFilters`, `inspectorTitle`, `inspectorContent`, `confirmIfDirty(action)`. Initializes `leftOpen`/`rightOpen` from `localStorage` or viewport width (`>=1280px` both open, `1024px–1279px` left open / right closed, `<1024px` both closed). Registers `keydown` listener for `Cmd/Ctrl+B`, `Cmd/Ctrl+J`, `Cmd/Ctrl+K`.
  - `TopCommandBar.tsx`: `44px` `#0F172A` (`var(--bg-command)`) bar with pane toggle buttons, brand mark, `⌘K` trigger, `"Waking server…"` / `"Offline"` badge, Material (`cobalt`/`teal`/`indigo`) + `HC` theme toggles, user chip, and Sign Out button.
  - `LeftExplorer.tsx`: `220px` sidebar (`<1024px` slide-over drawer) with Workspace Tree (exact role routes) + Active Context Outline (`explorerFilters`).
  - `RightInspector.tsx`: `320px` panel (`<1280px` slide-over drawer) rendering `inspectorTitle` + `inspectorContent`, or shortcut/theme guide fallback when empty.
  - `BottomStatusBar.tsx`: `26px` `#0F172A` footer with live API connection dot (`Connected` / `Waking server…` / `Offline`), role/path, `Unsaved changes` pill when `isDirty`, active theme badge, and `⌘B` / `⌘J` / `⌘K` hints.
  - `CommandPalette.tsx`: accessible modal dialog with search input, keyboard arrow/Enter navigation, and role-filtered routes + theme/pane commands.

- [ ] **Step 3: Run tests and typecheck, then commit Task 2**
  Run `cd frontend-vscode && npm test && npm run typecheck`. Commit Task 2.

---

### Task 3: Router (`createBrowserRouter` + `useBlocker`), Auth (`429` + Trim), Student Results, and 2-Pane CBT

**Files:**
- Create: `frontend-vscode/src/pages/Login.tsx`, `AccessDenied.tsx`, `NotFound.tsx`, `components/layout/ProtectedRoutes.tsx`
- Create: `frontend-vscode/src/pages/student/CandidatePortal.tsx`, `StudentResultsPage.tsx`, `ExamLobbyPage.tsx`, `ExamCBTPage.tsx`, `ExamFinishPage.tsx`, `ExamResultReportPage.tsx`
- Create: `frontend-vscode/src/components/FinishConfirmationModal.tsx`, `QuestionPalette.tsx`, `VirtualNumpad.tsx`
- Create: `frontend-vscode/src/App.tsx`, `frontend-vscode/src/main.tsx`
- Test: `frontend-vscode/src/pages/__tests__/LoginAndRouter.test.tsx`

- [ ] **Step 1: Write failing tests for `Login` (`trim` + `429`) and `App` router (`useBlocker` + CBT isolation)**
  Test:
  1. `Login.tsx` trims leading/trailing whitespace on `username` and `password` before calling `POST /auth/login/`.
  2. `Login.tsx` renders rate-limit retry message on HTTP `429`.
  3. `/student/exam/1/test` renders `ExamCBTPage` without `<WorkbenchShell />` (`TopCommandBar` / `LeftExplorer` absent).
  4. `useBlocker` blocks route change when `WorkbenchContext.isDirty` is `true` until confirmed.

- [ ] **Step 2: Implement Auth, Student pages, CBT components, and `createBrowserRouter` in `App.tsx`**
  - Port `Login.tsx` (adding `429` + `Retry-After` handling), `AccessDenied.tsx`, `NotFound.tsx`, `ProtectedRoutes.tsx`.
  - Port `CandidatePortal.tsx`, `ExamLobbyPage.tsx`, `ExamCBTPage.tsx`, `ExamFinishPage.tsx`, `ExamResultReportPage.tsx`, `FinishConfirmationModal.tsx`, `QuestionPalette.tsx`, `VirtualNumpad.tsx`.
  - Create `StudentResultsPage.tsx` calling `analyticsApi.getStudentResults()` and displaying results table + Right Inspector attempt breakdown.
  - Create `App.tsx` with `createBrowserRouter` covering every route in the Spec Route Table and attaching a `RouteBlockerBridge` component inside `<WorkbenchShell />` using `useBlocker(({ currentLocation, nextLocation }) => isDirty && currentLocation.pathname !== nextLocation.pathname)`.

- [ ] **Step 3: Run tests and typecheck, then commit Task 3**
  Run `cd frontend-vscode && npm test && npm run typecheck`. Commit Task 3.

---

### Task 4: Port & Wire Admin, Teacher, and Staff Pages into Left Explorer & Right Inspector

**Files:**
- Create: `frontend-vscode/src/pages/staff/QuestionBankPage.tsx`
- Create: `frontend-vscode/src/pages/teacher/TeacherDashboard.tsx`
- Create: `frontend-vscode/src/pages/admin/AdminDashboard.tsx`
- Create: `frontend-vscode/src/pages/staff/ExaminationsPage.tsx`, `BatchAnalyticsPage.tsx`, `StudentsPage.tsx`, `BatchesPage.tsx`, `CentersPage.tsx`, `FacultyPage.tsx`, `NoticesPage.tsx`, `StaffDashboard.tsx`
- Test: `frontend-vscode/src/pages/staff/__tests__/QuestionBankWorkbench.test.tsx`

- [ ] **Step 1: Write failing test for `QuestionBankPage` Workbench integration**
  Test:
  1. Clicking a question row calls `setInspector` so the Right Inspector displays the question stem (via `MathRenderer`), options, and answer key.
  2. Toggling density (`compact`/`relaxed`) and page size (`10`/`20`/`50`) persists in `localStorage`.
  3. Switching selected row while inline editor `isDirty` triggers `confirmIfDirty`.

- [ ] **Step 2: Port & enhance `QuestionBankPage.tsx`, `TeacherDashboard.tsx`, `AdminDashboard.tsx`, and remaining `staff/*` pages**
  - `QuestionBankPage.tsx`: register subject/type/difficulty quick filters into `LeftExplorer` via `setExplorerFilters`; register selected question's live LaTeX preview, answer key, and quick Edit/Add-to-Exam controls into `RightInspector` via `setInspector`; track inline form dirty state via `setDirty`; guard row switching with `confirmIfDirty`.
  - `TeacherDashboard.tsx`: wire selected exam & Capture Helper / Vault Unlock status into `RightInspector`.
  - `AdminDashboard.tsx`: wire System Health (`/core/system-status/`), Redis Cache flush (`/core/cache/flush/`), and Mind Chunk export status into `RightInspector`.
  - Port `ExaminationsPage.tsx`, `BatchAnalyticsPage.tsx`, `StudentsPage.tsx`, `BatchesPage.tsx`, `CentersPage.tsx`, `FacultyPage.tsx`, `NoticesPage.tsx`, and `StaffDashboard.tsx` cleanly into the workbench surface.

- [ ] **Step 3: Run full verification suite and commit Task 4**
  Run `cd frontend-vscode && npm test && npm run typecheck && npm run build`. Verify 0 errors, clean `dist/` output, and `git status` shows `frontend/` and `backend/` completely untouched. Commit Task 4.
