# Direction B — High-Contrast NTA Utility UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the `frontend/` React + Vite application to Direction B (High-Contrast NTA Utility) and wire all V2 UI panels (`System & Cache Health`, `Answer Vault` setup, `UnlockResultsModal`, `Org Public Key` badge, `Capture ZIP` + `WebP/Raw` + `Encrypted Key`) to the existing Django REST endpoints on `main`.

**Architecture:** Establish Direction B CSS tokens and `Plus Jakarta Sans` + `JetBrains Mono` typography in `tailwind.config.js` and `index.css`, strip leftover SaaS boilerplate (`Pro Plans`, `Upgrade Plan`, `Customize Site`, `Demo Videos`) from `Sidebar.tsx` and `Header.tsx`, wire the missing V2 API client helpers in `frontend/src/services/api.ts`, and restyle/upgrade the Auth, Admin, Teacher, and Student CBT pages while preserving all existing `ExamCryptoCache`, `useExamSyncManager`, KaTeX, and `ProtectedRoutes` behavior.

**Architecture Diagram:**

```mermaid
graph TD
    subgraph "Design System (Task 1)"
        T["tailwind.config.js + index.css (NTA Tokens)"] --> AUTH["Login / 403 AccessDenied / 404 NotFound"]
    end

    subgraph "Workspace Shell (Task 2)"
        T --> SHELL["Shell + Clean Sidebar + Header (No SaaS Boilerplate)"]
    end

    subgraph "Role Portals & V2 API Wiring (Tasks 3-5)"
        SHELL --> ADMIN["AdminDashboard + ExaminationsPage (UnlockResultsModal) + Org Vault Settings"]
        SHELL --> TEACHER["TeacherDashboard + QuestionBankPage (Capture ZIP + WebP/Raw + Encrypted Key)"]
        T --> STUDENT["CandidatePortal -> ExamLobbyPage -> ExamCBTPage (Alert #0F172A + Red <5m Timer) -> ExamResultReportPage"]
    end
```

**Tech Stack:** React 18, TypeScript, Vite 5, Tailwind CSS v3, Lucide React, KaTeX, Vitest.

**Spec:** [`docs/superpowers/specs/2026-12-03-direction-b-nta-ui-design.md`](file:///Users/aurtx/teamwork_projects/exam-kraft_reconstruction/docs/superpowers/specs/2026-12-03-direction-b-nta-ui-design.md)

---

## Global Constraints

- Frontend-only (`frontend/`); do not modify `backend/` endpoints, serializers, or models.
- Preserve 100% of existing `ExamCryptoCache`, `useExamSyncManager`, KaTeX math rendering, `prepareRequestHeaders` (`FormData`), and `ProtectedRoutes` `403` role isolation.
- Zero serif display fonts; use `Plus Jakarta Sans` + `JetBrains Mono` only.
- High-contrast NTA palette (`#F1F5F9` canvas, `#0F172A` command bar/ink, `#FFFFFF` surface, `#CBD5E1` crisp borders, `#2563EB` primary, `#16A34A` answered, `#DC2626` alert/not-answered, `#7C3AED` marked, `#D97706` offline/pending).

## Review Focus

1. **Stale `Content-Type` on Capture ZIP upload (`QuestionBankPage.tsx`):** Uploading a ZIP via `apiClient.post` must pass `FormData` cleanly so `prepareRequestHeaders` strips `application/json`. (Pinned in Task 4)
2. **Silent redirect vs `403` (`ProtectedRoutes.tsx` / `AccessDenied.tsx`):** Unauthorized role access must still render `AccessDenied` with the user's current role pill. (Pinned in Task 1)
3. **Invalid super password in `UnlockResultsModal` (`ExaminationsPage.tsx`):** Entering a wrong super password (`403` from `/examinations/:id/unlock-results/`) must show an inline `#DC2626` error inside the modal without closing it. (Pinned in Task 3)
4. **Low-time & offline alertness (`ExamCBTPage.tsx`):** Timer `< 300s` must shift to high-alert `#DC2626`, and offline time-over/submit must still render the locked `Upload Pending` screen. (Pinned in Task 5)
5. **Broken routes after SaaS boilerplate removal (`App.tsx` / `Sidebar.tsx`):** Removing `Pro Plans` / `Customize Site` / `Demo Videos` must not leave dangling links or broken imports. (Pinned in Task 2)

---

### Task 1: Direction B Tokens, Typography & Auth/Error Screens (`/login`, `/403`, `/404`)

**Files:**
- Modify: `frontend/index.html`
- Modify: `frontend/tailwind.config.js`
- Modify: `frontend/src/index.css`
- Modify: `frontend/src/pages/Login.tsx`
- Modify: `frontend/src/pages/AccessDenied.tsx`
- Modify: `frontend/src/pages/NotFound.tsx`
- Test: `frontend/src/components/layout/__tests__/ProtectedRoutes.test.tsx`

**Interfaces:**
- Produces: CSS variables `--bg-canvas`, `--bg-surface`, `--bg-command`, `--border-crisp`, `--accent-primary` in `frontend/src/index.css`; `Plus Jakarta Sans` + `JetBrains Mono` in `frontend/tailwind.config.js`; high-contrast NTA `Login`, `AccessDenied` (`403`), and `NotFound` (`404`).

- [ ] **Step 1: Update `frontend/index.html`, `frontend/tailwind.config.js`, and `frontend/src/index.css`**

Load `Plus Jakarta Sans` and `JetBrains Mono` from Google Fonts in `index.html`, update `fontFamily.sans` in `tailwind.config.js` to `['"Plus Jakarta Sans"', 'system-ui', 'sans-serif']`, and define Direction B CSS tokens in `index.css`.

- [ ] **Step 2: Restyle `Login.tsx`, `AccessDenied.tsx`, and `NotFound.tsx` to Direction B**

Apply `#F1F5F9` canvas, `#FFFFFF` cards with `border-[#CBD5E1]`, `#0F172A` accent top bar on Login, `#DC2626` inline validation error state, `#2563EB` primary buttons, and crisp `JetBrains Mono` role pill on `AccessDenied.tsx`.

- [ ] **Step 3: Run tests & build**

Run: `cd frontend && npx vitest run src/components/layout/__tests__/ProtectedRoutes.test.tsx && npm run typecheck && npm run build`
Expected: PASS (all existing `ProtectedRoutes` tests pass, 0 TS errors).

- [ ] **Step 4: Commit**

```bash
git add frontend/index.html frontend/tailwind.config.js frontend/src/index.css frontend/src/pages/Login.tsx frontend/src/pages/AccessDenied.tsx frontend/src/pages/NotFound.tsx
git commit -m "style(ui): apply Direction B NTA tokens, Plus Jakarta Sans typography, and auth/error screens"
```

---

### Task 2: Role-Aware Workspace Shell & Clean Non-Commercial Sidebar/Header

**Files:**
- Modify: `frontend/src/components/layout/Shell.tsx`
- Modify: `frontend/src/components/layout/Sidebar.tsx`
- Modify: `frontend/src/components/layout/Header.tsx`
- Modify: `frontend/src/App.tsx`
- Test: `frontend/src/components/layout/__tests__/Sidebar.test.tsx`

**Interfaces:**
- Produces: Clean open-source `Sidebar` (Admin: `Dashboard`, `Exams`, `Question Bank`, `Students`, `Batches`, `Faculty`, `Centres`, `Notices`, `Settings`; Teacher: `Dashboard`, `Question Bank`) with zero SaaS `Pro Plans` / `Upgrade Plan` / `Customize` / `Demo Videos` items; crisp `#FFFFFF` / `border-[#CBD5E1]` `Shell` and `Header`.

- [ ] **Step 1: Write failing test in `frontend/src/components/layout/__tests__/Sidebar.test.tsx`**

Verify that `Sidebar` renders no `"Pro Plans"`, `"Upgrade Plan"`, `"Customize"`, or `"Demo Videos"` text for `ORG_ADMIN` or `FACULTY`, and that `FACULTY` only sees `Dashboard` and `Question Bank`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npx vitest run src/components/layout/__tests__/Sidebar.test.tsx`
Expected: FAIL

- [ ] **Step 3: Update `Shell.tsx`, `Sidebar.tsx`, `Header.tsx`, and `App.tsx`**

Remove `/staff/plans`, `/staff/customize`, `/staff/demo-videos` routes (or redirect to `/admin-portal/settings`) and remove SaaS boilerplate from `Sidebar.tsx` and `Header.tsx`; apply `#F1F5F9` canvas and `#CBD5E1` crisp borders.

- [ ] **Step 4: Run tests & build**

Run: `cd frontend && npx vitest run src/ && npm run typecheck && npm run build`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/layout/Shell.tsx frontend/src/components/layout/Sidebar.tsx frontend/src/components/layout/Header.tsx frontend/src/App.tsx frontend/src/components/layout/__tests__/Sidebar.test.tsx
git commit -m "refactor(layout): strip SaaS boilerplate and apply Direction B workspace shell"
```

---

### Task 3: Admin Portal, UnlockResultsModal, Org Vault Setup & Management Tables

**Files:**
- Modify: `frontend/src/services/api.ts` (add `setupOrgVault`, `unlockExamResults` helpers)
- Modify: `frontend/src/pages/admin/AdminDashboard.tsx`
- Modify: `frontend/src/pages/staff/ExaminationsPage.tsx` (add `Unlock Results` button + `UnlockResultsModal`)
- Modify: `frontend/src/pages/StaffDashboard.tsx` (add `Answer Vault` initialization card)
- Modify: `frontend/src/pages/staff/BatchAnalyticsPage.tsx`
- Modify: `frontend/src/pages/staff/StudentsPage.tsx`, `FacultyPage.tsx`, `BatchesPage.tsx`, `CentersPage.tsx`, `NoticesPage.tsx` (Direction B crisp `#CBD5E1` borders, `#0F172A` text, `#2563EB` CTAs)
- Test: `frontend/src/services/__tests__/api.test.ts`

**Interfaces:**
- Produces: `apiClient` helpers `setupOrgVault(superPassword: string)` (`POST /organizations/setup-vault/`) and `unlockExamResults(examId: string, superPassword: string)` (`POST /examinations/${examId}/unlock-results/`).

- [ ] **Step 1: Add unit test in `frontend/src/services/__tests__/api.test.ts` for `setupOrgVault` and `unlockExamResults` payload shapes**

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npx vitest run src/services/__tests__/api.test.ts`
Expected: FAIL

- [ ] **Step 3: Implement API helpers, `UnlockResultsModal`, `Answer Vault` card, and Direction B styling across Admin pages**

Ensure `UnlockResultsModal` displays inline `#DC2626` error on `403` without closing, and `AdminDashboard.tsx` displays the 4-card KPI strip + `System & Cache Health` bar + 2×4 Quick Links.

- [ ] **Step 4: Run tests & build**

Run: `cd frontend && npx vitest run src/ && npm run typecheck && npm run build`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/services/api.ts frontend/src/services/__tests__/api.test.ts frontend/src/pages/admin/AdminDashboard.tsx frontend/src/pages/staff/ExaminationsPage.tsx frontend/src/pages/StaffDashboard.tsx frontend/src/pages/staff/BatchAnalyticsPage.tsx frontend/src/pages/staff/StudentsPage.tsx frontend/src/pages/staff/FacultyPage.tsx frontend/src/pages/staff/BatchesPage.tsx frontend/src/pages/staff/CentersPage.tsx frontend/src/pages/staff/NoticesPage.tsx
git commit -m "feat(admin): wire UnlockResultsModal, Org Answer Vault card, and Direction B admin views"
```

---

### Task 4: Teacher Studio & Question Bank (`Capture ZIP`, `WebP/Raw`, `Encrypted Key`)

**Files:**
- Modify: `frontend/src/services/api.ts` (add `getAdminPublicKey` and `importQuestionZip`)
- Modify: `frontend/src/pages/teacher/TeacherDashboard.tsx`
- Modify: `frontend/src/pages/staff/QuestionBankPage.tsx`

**Interfaces:**
- Produces: `getAdminPublicKey()` (`GET /question-banks/admin-public-key/`) and `importQuestionZip(paperId: string, zipFile: File)` (`POST /question-banks/${paperId}/import-zip/` using `FormData`).

- [ ] **Step 1: Update `api.ts` with `getAdminPublicKey` and `importQuestionZip` (`FormData`)**
- [ ] **Step 2: Upgrade `TeacherDashboard.tsx` with `Org Public Key active` live status badge, recent banks, and `Desktop Capture Helper Instructions` card**
- [ ] **Step 3: Upgrade `QuestionBankPage.tsx` with tabbed `Upload zone` (`Capture ZIP` / `Excel/CSV` / `JSON`), `WebP / Raw` diagram toggle, and Direction B crisp borders**
- [ ] **Step 4: Run tests & build**

Run: `cd frontend && npx vitest run src/ && npm run typecheck && npm run build`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/services/api.ts frontend/src/pages/teacher/TeacherDashboard.tsx frontend/src/pages/staff/QuestionBankPage.tsx
git commit -m "feat(teacher): add Org Public Key status, Capture ZIP upload tab, and Direction B Question Bank"
```

---

### Task 5: High-Alert Student Portal, Readiness Lobby, NTA CBT Room & Result Report

**Files:**
- Modify: `frontend/src/pages/student/CandidatePortal.tsx`
- Modify: `frontend/src/pages/student/ExamLobbyPage.tsx`
- Modify: `frontend/src/pages/student/ExamCBTPage.tsx`
- Modify: `frontend/src/pages/student/ExamFinishPage.tsx`
- Modify: `frontend/src/pages/student/ExamResultReportPage.tsx`

**Interfaces:**
- Preserves: `ExamCryptoCache`, `useExamSyncManager`, `View in full` modal, KaTeX math rendering, monotonic clock.

- [ ] **Step 1: Upgrade `CandidatePortal.tsx` and `ExamLobbyPage.tsx` to Direction B**

Apply `#0F172A` top bar, `JetBrains Mono` roll number, crisp `#CBD5E1` cards, and 2-column `General Examination Instructions` + `System Readiness Check` (`Start Examination` CTA).

- [ ] **Step 2: Upgrade `ExamCBTPage.tsx` to High-Alert NTA Utility**

Apply `#0F172A` top bar, `< 300s` `#DC2626` high-alert countdown badge, crisp `#CBD5E1` question & palette cards, NTA 4-state palette colors (`#16A34A`, `#DC2626`, `#7C3AED`, `#E2E8F0`), `Summary of Attempt` submission confirmation modal, and Direction B `Upload Pending` offline lock card.

- [ ] **Step 3: Upgrade `ExamFinishPage.tsx` and `ExamResultReportPage.tsx` to Direction B**

Apply monospace `Attempt ID` card, 3-metric result hero (`Total Score`, `Percentile`, `Cohort Rank`), section accuracy bars, and `Print Report` button.

- [ ] **Step 4: Run tests & build**

Run: `cd frontend && npx vitest run src/ && npm run typecheck && npm run build`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/student/CandidatePortal.tsx frontend/src/pages/student/ExamLobbyPage.tsx frontend/src/pages/student/ExamCBTPage.tsx frontend/src/pages/student/ExamFinishPage.tsx frontend/src/pages/student/ExamResultReportPage.tsx
git commit -m "style(cbt): apply Direction B High-Contrast NTA Utility to Student Portal, CBT Room, and Results"
```

---

## Self-Review Checklist

- **Spec coverage:** Tokens/typography & auth/403/404 (Task 1); Clean Shell/Sidebar/Header without SaaS boilerplate (Task 2); Admin Portal + `UnlockResultsModal` + `Answer Vault` + rosters (Task 3); Teacher Studio + `Org Public Key` + `Capture ZIP` + `WebP/Raw` (Task 4); Student Portal + Lobby + High-Alert CBT Room + Result Report (Task 5).
- **Global Constraints & Review Focus:** Backend untouched; `FormData` `Content-Type` preserved; `403` `AccessDenied` preserved; `<300s` `#DC2626` alert timer & offline `Upload Pending` lock pinned; SaaS routes cleaned up cleanly.
