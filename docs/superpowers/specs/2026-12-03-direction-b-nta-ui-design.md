# Exam-Kraft UI Redesign — Direction B: High-Contrast NTA Utility

**Date:** 2026-12-03  
**Status:** Draft (Pending Builder Check & User Approval)  
**Scope:** Frontend UI/UX overhaul (`frontend/`) — no backend API or database schema changes.

---

## 1. Intent & Why

Exam-Kraft serves Indian competitive exam institutes (JEE / NEET / NTA pattern). While relaxed, warm-toned SaaS dashboards feel pleasant for casual browsing, **candidates taking a 3-hour high-stakes exam perform best when the interface puts them in a crisp, alert, exam-room state of mind**.

**Direction B (High-Contrast NTA Utility)** pairs a stark, high-contrast visual hierarchy (deep navy `#0F172A` command bars, cool slate `#F1F5F9` canvas, pure white `#FFFFFF` panels with crisp `#CBD5E1` borders, and unmistakable NTA status signals) with the functional layouts and components distilled from the 23 reference screens—giving Admins and Teachers fast, dense operational control while keeping Students subconsciously focused and alert.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Unify all `frontend/` pages under one cohesive **High-Contrast NTA Utility** design system (`Plus Jakarta Sans` + `JetBrains Mono`, zero serif headings).
- Preserve 100% of existing V2 functionality: single `/login`, strict role separation (`/admin-portal`, `/teacher`, `/student`, `/403`, `/404`), `SystemStatus` + Redis flush, `UnlockResults` super-password modal, Teacher Question Bank upload (`Capture ZIP`, `Excel/CSV`, `JSON`) + `WebP/Raw` toggle + `EncryptedKey`, Student CBT `ExamCryptoCache` + `useExamSyncManager` + `Upload Pending` lock + `View in full`, and KaTeX rendering.
- Ensure every page works cleanly on both desktop (`1440px`) and mobile (`375px`) viewports (collapsible sidebar drawer, responsive tables/cards, slide-over CBT question palette).

### Non-Goals
- Modifying Django backend endpoints, serializers, or database models.
- Removing or breaking `frontend-preview/` (the throwaway prototype remains separate).

### Anti-Goals
- **No relaxed/editorial styling:** Avoid warm ivory backgrounds, decorative serif display fonts, or low-contrast hairline borders that wash out on lab monitors.
- **No silent role redirects:** Unauthorized role navigation must render `/403` (`AccessDenied`) explicitly.
- **No plaintext answer-key exposure or broken `FormData` uploads.**

---

## 3. Approaches Considered

1. **Direction A — Editorial Academic Precision** (Warm ivory `#F7F6F2`, `Instrument Serif` headings, soft `#E5E2D9` borders).
   - *Trade-off:* Calm and magazine-like, but too relaxed for competitive exam rooms and prone to contrast wash-out on low-end lab monitors.
2. **Direction B — High-Contrast NTA Utility *(Selected)*** (Cool slate `#F1F5F9`, deep navy `#0F172A` bars, crisp `#FFFFFF` panels, `Plus Jakarta Sans` + `JetBrains Mono`, classic NTA palette & alert signals).
   - *Trade-off:* Prioritizes functional density, monitor contrast, and exam-room alertness over boutique editorial aesthetics.
3. **Direction C — Command-First Split Workspace** (Slim icon rail, `Cmd+K` everywhere, inline master-detail panels on every route).
   - *Trade-off:* Fast for power users, but steeper learning curve for first-time faculty and students.

---

## 4. Design Tokens (`frontend/src/index.css` & `tailwind.config.js`)

| Token | Value | Usage |
|---|---|---|
| `--bg-canvas` | `#F1F5F9` | App & portal background (cool slate) |
| `--bg-surface` | `#FFFFFF` | Cards, tables, question area, modals |
| `--bg-subtle` | `#F8FAFC` | Table headers, secondary panels, dropzones |
| `--bg-command` | `#0F172A` | CBT top bar, active high-alert headers |
| `--border-crisp` | `#CBD5E1` | Card & table borders (high visibility on lab screens) |
| `--text-primary` | `#0F172A` | Primary headings, question text, table cells |
| `--text-muted` | `#475569` | Labels, metadata, timestamps |
| `--accent-primary` | `#2563EB` (hover `#1D4ED8`) | Primary CTAs, active nav, selected option ring |
| `--accent-soft` | `#EFF6FF` | Active sidebar item, selected option fill |
| `--status-answered` | `#16A34A` | NTA Answered / Healthy / Unlocked |
| `--status-not-answered` | `#DC2626` | NTA Not Answered / Validation Error / Alert |
| `--status-marked` | `#7C3AED` | NTA Marked for Review |
| `--status-warning` | `#D97706` | Offline / Upload Pending / Vault Locked |
| `--font-sans` | `'Plus Jakarta Sans', system-ui, sans-serif` | All UI, headings, and question prose |
| `--font-mono` | `'JetBrains Mono', monospace` | Timers, QIDs, Roll Numbers, Batch Codes, Encrypted Keys |
| `--radius-card` | `12px` (`rounded-xl`) | Crisp, utilitarian card corners |
| `--radius-control` | `8px` (`rounded-lg`) | Inputs, buttons, palette cells |

---

## 5. Page Structure & Component Architecture

### A. Auth & Error Shell (No Sidebar)
- **`/login` (`Login.tsx`):** Centered sharp-bordered card (`#FFFFFF`, `border-[#CBD5E1]`) on `#F1F5F9` with `#0F172A` top accent bar, `EK` mark, `Username or Roll Number`, `Password` with inline `#DC2626` validation state, and full-width `#2563EB` `Sign In` button.
- **`/403` (`AccessDenied.tsx`):** Centered card with bold `403`, `Access Denied`, `Current Role: <ROLE>` monospace pill, and `Return to Dashboard` button.
- **`/404` (`NotFound.tsx`):** Centered `404`, `Page Not Found`, helper copy, and `Return to Dashboard` button.

### B. Admin & Teacher Workspace Shell (`Shell.tsx`, `Sidebar.tsx`, `Header.tsx`)
- **Desktop:** Fixed `240px` white left sidebar with `1px solid #CBD5E1` right border, `64px` top header with institute name, global search bar, notification indicator, and user/role pill (`ORG_ADMIN` / `FACULTY`).
- **Mobile:** Collapsible slide-over sidebar drawer triggered from the top header.
- **Admin Pages (`/admin-portal/*`):**
  - `AdminDashboard.tsx`: 4-card KPI strip (`Active Candidates`, `Locked Answer Vaults`, `Redis`, `Database`), full-width `System & Cache Health` bar with `Flush Redis Cache`, and 2×4 `Quick Links` grid.
  - `ExaminationsPage.tsx`: Top toolbar (`+ New Examination`, search, status filter) + dense 6-column table with `Unlock Results` action on closed exams, `CreateExamModal`, and `UnlockResultsModal` (super-password input + in-memory decryption note).
  - `BatchAnalyticsPage.tsx`: `← Back to Exams`, 4 KPI cards, `Score Distribution` histogram + `Subject Breakdown` bars, and searchable rank leaderboard with `View Report` links.
  - `StudentsPage.tsx`, `FacultyPage.tsx`, `BatchesPage.tsx`, `CentersPage.tsx`, `NoticesPage.tsx`, `StaffDashboard.tsx` (Org Branding + `Answer Vault` initialization card with irreversible-loss warning).
- **Teacher Pages (`/teacher/*`):**
  - `TeacherDashboard.tsx`: Strictly 2-item sidebar (`Dashboard`, `Question Bank`), `Org Public Key active` status badge, `+ Open Question Bank` CTA, recent banks/papers cards, and `Desktop Capture Helper Instructions` card.
  - `QuestionBankPage.tsx`: Tabbed `Upload zone` (`Capture ZIP`, `Excel/CSV`, `JSON`) + Master-Detail paper/question browser + split question editor (KaTeX preview, `Type selector`, `Options`, `Diagram preview` with `WebP / Raw` toggle, and `Encrypted answer key` input).

### C. Student & Alert CBT Shell (`/student/*` — No Sidebar)
- **`CandidatePortal.tsx`:** High-contrast top bar (`EK`, candidate name + monospace Roll No, `Sign out`), live/upcoming/completed exam cards with offline preload badge and `Enter CBT` / `View Scorecard` CTAs.
- **`ExamLobbyPage.tsx`:** 2-column split: `General Examination Instructions` + `Question Status Legend` on left, `System Readiness Check` (`Server Sync`, `Fullscreen Mode`, `Webcam` + `Test Camera`) and `Start Examination` CTA on right.
- **`ExamCBTPage.tsx`:**
  - `#0F172A` high-alert top bar: Exam title, `Synced` / `Offline` pill, Calculator toggle, large `JetBrains Mono` countdown timer (turns `#DC2626` under 5 minutes), and `Submit` button.
  - Section tab bar (`Physics`, `Chemistry`, `Maths`) with crisp active underline.
  - Left 8-col Question Card: Question number + marks (`+4 / -1`), KaTeX stem, diagram with floating `View in full` button (opens high-res `raw_image_url` modal), radio/multi/numerical inputs, and bottom action bar (`Previous`, `Clear Response`, `Mark for Review & Next`, `Save & Next`).
  - Right 4-col `Question Palette` (slide-over drawer on mobile): NTA 4-state legend (`Answered` `#16A34A`, `Not Answered` `#DC2626`, `Marked` `#7C3AED`, `Not Visited` `#E2E8F0`) + numbered grid.
  - `Summary of Attempt` confirmation modal before final submit.
  - `Upload Pending` full-screen lock card when offline at timer-over/submit (`Answers are saved encrypted on this device`), auto-uploading and purging IndexedDB on reconnect.
- **`ExamFinishPage.tsx` & `ExamResultReportPage.tsx`:** Submission confirmation card (`Attempt ID`, `Status`, `Submitted At`) and Result Report (3-metric hero `Total Score` / `Percentile` / `Cohort Rank`, `Section Accuracy` bars, `Time per Question` chart, `Question-by-Question Review` grid, `Print Report`).

---

## 6. Key Interaction States

- **CBT Timer & Network Alertness:** Timer under 5 minutes shifts badge to `#DC2626`; dropping offline switches header pill to `#D97706` (`Offline • Encrypted`) without interrupting answering; timer-over/submit while offline triggers the `Upload Pending` lock until reconnect.
- **Role Boundary:** Navigating across roles renders `AccessDenied` (`/403`) with zero silent redirects.
- **Vault States:** Uninitialized vault shows warning in Settings; locked exam shows `Unlock Results` action; invalid super password shows inline `#DC2626` error in modal.

---

## 7. Existing Backend Endpoints to Wire (No Backend Changes Needed)

The backend endpoints for the V2 features already exist on `main` and should be wired directly in `frontend/src/services/api.ts`:
- `GET /api/v1/core/system-status/` & `POST /api/v1/core/cache/flush/` (`AdminDashboard.tsx`)
- `POST /api/v1/organizations/setup-vault/` (`StaffDashboard.tsx` / Org Settings `Answer Vault` card)
- `POST /api/v1/examinations/<uuid:id>/unlock-results/` (`ExaminationsPage.tsx` `UnlockResultsModal`)
- `GET /api/v1/question-banks/admin-public-key/` & `POST /api/v1/question-banks/<uuid:paper_id>/import-zip/` (`TeacherDashboard.tsx` & `QuestionBankPage.tsx`)

## 8. Design Calls Made (For Your Review)

- **Remove SaaS Boilerplate from `Sidebar.tsx` & `Header.tsx` (Our Call):** Drop `Pro Plans`, `Upgrade Plan`, `Customize Site`, and `Demo Videos` from the Admin sidebar/header since Exam-Kraft is an open-source, non-commercial platform, and keep search per-page inside each table/roster rather than building a new cross-resource global search API.
- **Wire V2 UI Panels to Existing Backend APIs (Our Call):** Build the `Answer Vault` setup card, `UnlockResultsModal`, `Org Public Key` badge, and `Capture ZIP` / `WebP vs Raw` preview against the existing Django endpoints listed in Section 7.

## 9. Left to the Builder

- Exact Tailwind utility classes and responsive grid breakpoints per component.
- Preserving all existing `apiClient`, `studentExamApi`, `examCryptoCache`, and `useExamSyncManager` hooks and unit tests.
- Running `npx vitest run src/`, `npm run typecheck`, and `npm run build` after changes.
