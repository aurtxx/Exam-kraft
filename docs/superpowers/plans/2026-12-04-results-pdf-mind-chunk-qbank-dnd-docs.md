# Results PDF, Mind Chunk Diagnostics, Question Bank DnD & GitHub Docs Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Compact/Relaxed density + `10/20/50` pagination, drag-and-drop from Question Bank to Exam Paper, Auto-LaTeX color-highlighted Result PDFs (Monthly/Student/Selected), an Admin "Mind Chunk" ML/statistical diagnostic exporter for AI agents, and an animated GitHub README preview + full documentation on `main`.

**Tech Stack:** Django 5, DRF, PostgreSQL/SQLite, Redis, React 18, TypeScript, Tailwind CSS, KaTeX, HTML5 Drag & Drop, SVG animation, Vitest, pytest.

---

### Task 1: Backend Mind Chunk Engine, Results Export Aggregation, Pagination & Exam Add-Question API

**Files:**
- Create: `backend/apps/analytics/mind.py`
- Modify: `backend/apps/analytics/views.py` & `backend/apps/analytics/urls.py`
- Modify: `backend/apps/examinations/views.py` & `backend/apps/examinations/urls.py`
- Modify: `backend/apps/question_bank/views.py` (search + `page_size` 10/20/50 support if not already)
- Create: `backend/apps/analytics/tests_mind_and_export.py`

**Interfaces:**
- `GET /api/v1/analytics/mind-chunk/` (Admin-only): returns `{ generated_at, summary, anomalies, system_health, agent_instructions, markdown_prompt }` where `anomalies` flags mis-keyed/high-fail-rate questions (top-quartile candidates failing), slow questions, and offline/cache/DB issues.
- `GET /api/v1/analytics/results-export/?scope=monthly|student|selected&month=YYYY-MM&student_id=...&attempt_ids=...`: returns structured result rows with per-question LaTeX prompts and analytic color tags (`strong` / `trap` / `slow`).
- `POST /api/v1/examinations/<uuid:id>/add-question/`: accepts `{ "question_id": "<uuid>" }`, attaches/clones the question into the exam's `question_bank` (preserving `encrypted_answer_payload`, images, options), and invalidates `exam_delivery:{exam_id}`.

---

### Task 2: Question Bank Search, Density (`Compact`/`Relaxed`), `10/20/50` Pagination & Drag-and-Drop to Exam Paper

**Files:**
- Modify: `frontend/src/services/api.ts` (add `addQuestionToExam`, `getMindChunk`, `getResultsExport`)
- Modify: `frontend/src/pages/staff/QuestionBankPage.tsx`
- Create: `frontend/src/pages/staff/__tests__/QuestionBankDnD.test.tsx`

**Features:**
- `Compact` / `Relaxed` density toggle + `10 / 20 / 50` per-page selector + live search bar.
- Draggable question cards (`draggable`, `onDragStart`) + right-side **Drop onto Exam Paper** target list calling `addQuestionToExam(examId, questionId)` with instant visual feedback.

---

### Task 3: Auto-LaTeX Result PDF Generator (`Monthly` / `Student` / `Selected`) + Mind Chunk Exporter UI

**Files:**
- Modify: `frontend/src/pages/staff/BatchAnalyticsPage.tsx` (Compact/Relaxed + 10/20/50 pagination + multi-select checkboxes + **Export Analytic PDF** modal for Monthly / Single Student / Selected Students)
- Modify: `frontend/src/pages/student/ExamResultReportPage.tsx` (Auto-LaTeX color-highlighted analytic bands + Print/PDF view)
- Modify: `frontend/src/pages/admin/AdminDashboard.tsx` (**Download Mind Chunk (AI Agent Packet)** card downloading `.json` + `.md`)
- Modify: `frontend/src/index.css` (`@media print` rules for clean A4 Result PDFs)

---

### Task 4: GitHub Repo Presentation, Animated SVG Preview & Full Documentation on `main`

**Files:**
- Create: `docs/assets/exam-kraft-preview.svg` (animated SVG preview showcasing Direction B NTA CBT Room, Teacher Capture + Key Vault, and Offline Encrypted Sync)
- Modify: `README.md` (SaaS-grade open-source presentation: animated SVG banner, feature matrix, architecture diagram, Quick Start for Cloud & LAN/WAN Docker, Teacher Capture Helper, Encrypted Vault, Mind Chunk AI Diagnostics, and License)
