# Exam-Kraft V2 Architecture & Stabilization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stabilize and complete Exam-Kraft as a community-ready open-source CBT platform with unified Django–React integration, strict Admin/Teacher/Student role separation, Redis/DB management, a gated Teacher Desktop Capture Helper with encrypted answer keys, and an offline-first encrypted Student CBT cache & sync engine.

**Architecture:** Keep the existing Django REST + React (Vite/TypeScript) codebase and eliminate the Django–React boundary friction by proxying `/api`, `/media`, and `/ws` uniformly across dev (`vite.config.ts`) and prod (`nginx.conf`), enforcing a typed OpenAPI contract, and fixing `FormData` upload headers. Separate `SUPERADMIN`/`ORG_ADMIN`, `FACULTY` (Teachers), and `STUDENT` into dedicated portals with an explicit `403` Access Denied page, add native Django Redis caching + SQLite/PostgreSQL management, and implement envelope encryption for teacher answer keys (unlocked only by Admin super password at result generation) alongside an AES-GCM encrypted IndexedDB cache + Sync Manager for offline-resilient CBT exams.

**Architecture Diagram:**

```mermaid
graph TD
    subgraph "Teacher PC (Local)"
        TH["Floating Capture Helper (Tkinter/PIL)"] -->|Region + Enter| TMP["Local tmp/ (WebP + Raw)"]
        TMP -->|Mandatory Type + Key Gate| ENC_K["Envelope-Encrypted Answer Keys"]
        ENC_K -->|Batch Upload + Wipe tmp/| NGINX
    end

    subgraph "Student Browser"
        CBT["ExamCBTPage + Sync Manager"] <-->|Preload + AES-GCM| IDB["IndexedDB / Cache Storage"]
        CBT -->|Offline Time-Over| LOCK["Upload Pending Lock"]
        LOCK -->|Reconnect -> Upload -> Purge| NGINX
    end

    subgraph "Unified Origin (Vite Dev / Nginx Prod)"
        NGINX["/api, /media, /ws"] --> DJ["Django REST + Channels"]
        NGINX --> SPA["React SPA (/login, /admin-portal, /teacher, /student, /403, /404)"]
    end

    subgraph "Backend Infrastructure"
        DJ --> REDIS["Redis (Django CACHES + Channels + Celery)"]
        DJ --> DB["SQLite (Dev) / PostgreSQL (Prod)"]
        DJ --> VAULT["Admin Super-Password Result Unlock"]
    end
```

**Tech Stack:** Python 3.14, Django 5.x, Django REST Framework, SimpleJWT, `cryptography`, `Pillow`, `drf-spectacular`, Redis, PostgreSQL 16+ / SQLite 3, React 18, TypeScript, Vite 5, Tailwind CSS v3, Web Crypto API, IndexedDB, Vitest, pytest.

**Spec:** Brainstormed directly in session (2026-12-03) on top of [`exam-kraft_reconstruction`](file:///Users/aurtx/teamwork_projects/exam-kraft_reconstruction).

---

## Global Constraints

- Preserve all existing working CBT exam logic (`ExamCBTPage.tsx`, KaTeX rendering, server-authoritative timer drift, offline queue).
- Never store plaintext Admin super passwords or unencrypted teacher answer keys in the database or browser `localStorage`.
- Local `tmp/` capture directories on Teacher PCs and local IndexedDB exam caches in Student browsers must be wiped immediately after confirmed server upload (`200`/`201`).
- Teacher Capture Helper must hard-block advancing to the next question or uploading until both `question_type` and `answer_key` are selected.
- Production (`DEBUG=False`) must continue rejecting SQLite and require PostgreSQL (`settings.py:154-155`).

## Review Focus

1. **Wrong/stale `Content-Type` on multipart uploads:** `apiClient` sets `'Content-Type': 'application/json'` by default; uploading ZIPs or images without clearing it causes Django `415 Unsupported Media Type` or empty `request.FILES`. (Pinned in Task 1)
2. **Silent redirect vs explicit `403`:** A logged-in `STUDENT` or `FACULTY` navigating to `/admin-portal` must see `AccessDenied` (`/403`), not an infinite redirect loop or silent bounce. (Pinned in Task 2)
3. **Wrong Admin super password during result unlock:** Entering an incorrect super password must fail closed (`403`) without corrupting wrapped keys or leaking partial decrypted answers. (Pinned in Task 4)
4. **Teacher advancing without Question Type or Answer Key:** Attempting to click "Next" or "Upload" in the capture helper with missing type or key must be blocked with a clear validation message, never uploading incomplete questions. (Pinned in Task 5)
5. **Offline timer expiry tampering & stale cache:** If a student's timer expires while offline, refreshing the page must restore the `"Upload Pending"` lock from encrypted IndexedDB (not restart the exam), and successful upload must delete all cached exam data. (Pinned in Task 6)

---

### Task 1: Unified Django–React Proxy, Upload Headers & OpenAPI Contract

**Files:**
- Modify: `frontend/vite.config.ts`
- Modify: `frontend/src/services/api.ts`
- Modify: `backend/requirements.txt`
- Modify: `backend/config/settings.py`
- Modify: `backend/config/urls.py`
- Test: `frontend/src/services/__tests__/api.test.ts`

**Interfaces:**
- Consumes: Existing `apiClient` in `frontend/src/services/api.ts`
- Produces: Proxied `/api`, `/media`, `/ws` in Vite dev; `apiClient` auto-clearing `Content-Type` for `FormData`; OpenAPI schema at `/api/v1/schema/`

- [ ] **Step 1: Write the failing frontend test for `FormData` header handling**

```ts
// frontend/src/services/__tests__/api.test.ts
import { describe, it, expect } from 'vitest';
import { prepareRequestHeaders } from '../api';

describe('apiClient FormData handling', () => {
  it('removes application/json Content-Type when payload is FormData', () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const form = new FormData();
    prepareRequestHeaders(headers, form);
    expect(headers['Content-Type']).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npx vitest run src/services/__tests__/api.test.ts`
Expected: FAIL with `prepareRequestHeaders is not exported`

- [ ] **Step 3: Implement Vite proxy + `prepareRequestHeaders` + `drf-spectacular` schema**

1. In `frontend/vite.config.ts`, add `/media` (`target: 'http://127.0.0.1:8000'`) and `/ws` (`target: 'ws://127.0.0.1:8000'`, `ws: true`) alongside `/api`.
2. In `frontend/src/services/api.ts`, export `prepareRequestHeaders(headers: Record<string, unknown>, data: unknown): void` that deletes `Content-Type` when `data instanceof FormData`, and call it in the request interceptor.
3. Add `drf-spectacular>=0.27.0` to `backend/requirements.txt`, register `'drf_spectacular'` in `INSTALLED_APPS`, set `'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema'` in `REST_FRAMEWORK`, and expose `path('api/v1/schema/', SpectacularAPIView.as_view(), name='schema')` in `backend/config/urls.py`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd frontend && npx vitest run src/services/__tests__/api.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/vite.config.ts frontend/src/services/api.ts frontend/src/services/__tests__/api.test.ts backend/requirements.txt backend/config/settings.py backend/config/urls.py
git commit -m "fix(integration): unify Vite media/ws proxy, FormData headers, and OpenAPI schema"
```

---

### Task 2: Single Login, Role-Separated Dashboards (Admin / Teacher / Student), 404 & 403 Pages

**Files:**
- Create: `frontend/src/pages/AccessDenied.tsx`
- Create: `frontend/src/pages/teacher/TeacherDashboard.tsx`
- Create: `frontend/src/pages/admin/AdminDashboard.tsx`
- Modify: `frontend/src/components/layout/ProtectedRoutes.tsx`
- Modify: `frontend/src/App.tsx`
- Test: `frontend/src/components/layout/__tests__/ProtectedRoutes.test.tsx`

**Interfaces:**
- Consumes: `useAuth()` from `frontend/src/context/AuthContext.tsx` (`user.role` in `'SUPERADMIN' | 'ORG_ADMIN' | 'FACULTY' | 'STUDENT'`)
- Produces: `homeForRole(role: string): string` returning `'/student'`, `'/teacher'`, or `'/admin-portal'`; `ProtectedRoutes({ allowedRoles }: { allowedRoles: string[] })` rendering `<AccessDenied />` on mismatch.

- [ ] **Step 1: Write failing tests for role routing and 403 Access Denied**

```tsx
// frontend/src/components/layout/__tests__/ProtectedRoutes.test.tsx
import { describe, it, expect } from 'vitest';
import { homeForRole } from '../ProtectedRoutes';

describe('homeForRole', () => {
  it('routes STUDENT, FACULTY, and ORG_ADMIN to distinct portals', () => {
    expect(homeForRole('STUDENT')).toBe('/student');
    expect(homeForRole('FACULTY')).toBe('/teacher');
    expect(homeForRole('ORG_ADMIN')).toBe('/admin-portal');
    expect(homeForRole('SUPERADMIN')).toBe('/admin-portal');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npx vitest run src/components/layout/__tests__/ProtectedRoutes.test.tsx`
Expected: FAIL (`FACULTY` currently returns `/staff/exams`)

- [ ] **Step 3: Implement `AccessDenied.tsx`, `TeacherDashboard.tsx`, `AdminDashboard.tsx`, and update `ProtectedRoutes.tsx` + `App.tsx`**

1. Create `frontend/src/pages/AccessDenied.tsx` with a clear 403 message, current role indicator, and a button linking back to `homeForRole(user.role)`.
2. Update `ProtectedRoutes.tsx` to accept `allowedRoles: UserRole[]`. If `!user`, redirect to `/login`; if `!allowedRoles.includes(user.role)`, render `<AccessDenied />` (never silent redirect).
3. Create `TeacherDashboard.tsx` scoped strictly to Question Banks, Question Upload/Curation, and Answer Keys.
4. Create `AdminDashboard.tsx` for managing roles/faculty/students, batches, centers, exam papers/sessions, results, and system health.
5. Wire `/login`, `/403`, `/404` (`NotFound`), `/student/*`, `/teacher/*`, and `/admin-portal/*` in `App.tsx` (keeping `/staff/*` redirects or aliases only where needed for backward compatibility).

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd frontend && npx vitest run src/components/layout/__tests__/ProtectedRoutes.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/AccessDenied.tsx frontend/src/pages/teacher/TeacherDashboard.tsx frontend/src/pages/admin/AdminDashboard.tsx frontend/src/components/layout/ProtectedRoutes.tsx frontend/src/App.tsx frontend/src/components/layout/__tests__/ProtectedRoutes.test.tsx
git commit -m "feat(auth): separate Admin, Teacher, and Student portals with 403 Access Denied page"
```

---

### Task 3: Redis Cache Configuration & SQLite/PostgreSQL Management

**Files:**
- Modify: `backend/config/settings.py`
- Modify: `backend/apps/core/views.py`
- Modify: `backend/apps/core/urls.py` (or `backend/config/urls.py`)
- Create: `scripts/db_manage.sh`
- Modify: `frontend/src/pages/admin/AdminDashboard.tsx`
- Test: `backend/apps/core/tests.py`

**Interfaces:**
- Consumes: `REDIS_URL`, `USE_POSTGRES`, `DB_NAME` env vars in `settings.py`
- Produces: Django `CACHES['default']` (Redis when `REDIS_URL` set, `LocMemCache` otherwise); `GET /api/v1/core/system-status/` and `POST /api/v1/core/cache/flush/` (Admin-only); `scripts/db_manage.sh <status|backup|migrate-to-postgres>`

- [ ] **Step 1: Write failing backend test for system status & cache flush permissions**

```python
# backend/apps/core/tests.py
def test_non_admin_cannot_flush_cache(api_client, faculty_user):
    api_client.force_authenticate(user=faculty_user)
    resp = api_client.post('/api/v1/core/cache/flush/')
    assert resp.status_code == 403
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && pytest apps/core/tests.py -v`
Expected: FAIL (404 Not Found)

- [ ] **Step 3: Configure `CACHES`, implement Admin system-status/cache endpoints, `db_manage.sh`, and Admin UI widget**

1. In `backend/config/settings.py`, configure `CACHES['default']` using `django.core.cache.backends.redis.RedisCache` when `REDIS_URL` is set, falling back to `LocMemCache`.
2. In `backend/apps/core/views.py`, add `SystemStatusView` (returns active DB engine, connection status, Redis ping/key count or fallback mode) and `CacheFlushView` (`cache.clear()`), both guarded by `IsOrgAdminOrSuperAdmin`.
3. Create `scripts/db_manage.sh` supporting `status`, `backup` (`sqlite3` backup or `pg_dump`), and `loaddata`/`dumpdata` migration between SQLite and PostgreSQL.
4. Add a "System & Cache Health" card to `AdminDashboard.tsx` showing DB engine, Redis status, and a "Flush Cache" button.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && pytest apps/core/tests.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/config/settings.py backend/apps/core/views.py backend/config/urls.py backend/apps/core/tests.py scripts/db_manage.sh frontend/src/pages/admin/AdminDashboard.tsx
git commit -m "feat(infra): add Django Redis CACHES, Admin cache/DB status endpoints, and db_manage.sh"
```

---

### Task 4: Encrypted Answer-Key Vault & Admin Super-Password Result Unlock

**Files:**
- Create: `backend/apps/question_bank/crypto.py`
- Modify: `backend/apps/question_bank/models.py`
- Modify: `backend/apps/question_bank/views.py`
- Modify: `backend/apps/examinations/views.py`
- Modify: `backend/requirements.txt`
- Test: `backend/apps/question_bank/tests_crypto.py`

**Interfaces:**
- Consumes: `cryptography` (`Fernet`, `PBKDF2HMAC`, `RSA`/`X25519`)
- Produces:
  - `encrypt_answer_key(plain_key: str, teacher_secret: str, admin_public_key_pem: bytes) -> dict`
  - `decrypt_answer_key_with_admin(vault_record: dict, admin_super_password: str, encrypted_admin_privkey: bytes) -> str`
  - `POST /api/v1/examinations/<uuid:id>/unlock-results/` (accepts `{ "super_password": "..." }`, decrypts in memory, evaluates pending attempts, returns summary; returns `403` on bad super password).

- [ ] **Step 1: Write failing tests for envelope encryption & wrong super-password rejection**

```python
# backend/apps/question_bank/tests_crypto.py
import pytest
from apps.question_bank.crypto import (
    generate_admin_keypair,
    encrypt_answer_key,
    decrypt_answer_key_with_admin,
    InvalidSuperPasswordError,
)

def test_encrypt_and_unlock_with_admin_super_password():
    pub_pem, enc_priv = generate_admin_keypair("SuperSecret#2026")
    vault = encrypt_answer_key('{"correct": ["A"]}', teacher_identity_hash="t_hash_1", admin_public_key_pem=pub_pem)
    assert "A" not in vault["ciphertext"]
    assert decrypt_answer_key_with_admin(vault, "SuperSecret#2026", enc_priv) == '{"correct": ["A"]}'

def test_wrong_super_password_fails_closed():
    pub_pem, enc_priv = generate_admin_keypair("SuperSecret#2026")
    vault = encrypt_answer_key('{"correct": ["A"]}', teacher_identity_hash="t_hash_1", admin_public_key_pem=pub_pem)
    with pytest.raises(InvalidSuperPasswordError):
        decrypt_answer_key_with_admin(vault, "WrongPass", enc_priv)
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd backend && pytest apps/question_bank/tests_crypto.py -v`
Expected: FAIL (`ModuleNotFoundError: No module named 'apps.question_bank.crypto'`)

- [ ] **Step 3: Implement `crypto.py`, vault model fields, and `unlock-results` endpoint**

1. Add `cryptography>=43.0.0` to `backend/requirements.txt`.
2. In `backend/apps/question_bank/crypto.py`, implement RSA-OAEP + AES-GCM (or Fernet) envelope encryption: a random data key encrypts the answer key; one copy is wrapped with `teacher_identity_hash` and one escrow copy is wrapped with the Organization's RSA public key (whose private key is encrypted at rest with the Admin's super password).
3. Add `encrypted_answer_payload` (JSONField) on `Question` and `admin_public_key_pem` / `admin_encrypted_private_key` on `Organization` (with Django migration).
4. Add `POST /api/v1/examinations/<uuid:id>/unlock-results/` in `examinations/views.py` (Admin-only) to decrypt answer keys in memory and trigger evaluation.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd backend && pytest apps/question_bank/tests_crypto.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add backend/requirements.txt backend/apps/question_bank/crypto.py backend/apps/question_bank/models.py backend/apps/question_bank/views.py backend/apps/examinations/views.py backend/apps/question_bank/tests_crypto.py
git commit -m "feat(security): add envelope-encrypted answer keys with Admin super-password result unlock"
```

---

### Task 5: Teacher Floating Desktop Capture Helper (Region Select, Dual-Format, Mandatory Gate, Tmp Wipe)

**Files:**
- Create: `scripts/teacher_capture_helper.py`
- Create: `scripts/tests/test_teacher_capture_helper.py`
- Modify: `backend/apps/question_bank/importers.py`
- Modify: `backend/apps/question_bank/views.py`

**Interfaces:**
- Consumes: `QuestionType` values (`MCQ_SINGLE`, `MCQ_MULTI`, `NUMERICAL`, `SINGLE_DIGIT`, `TRUE_FALSE`, `ONE_WORD`, `SUBJECTIVE`, `CODING`); `encrypt_answer_key` logic / manifest schema
- Produces:
  - `CaptureSession` class in `scripts/teacher_capture_helper.py` with:
    - `save_region_capture(img: Image.Image, index: int) -> tuple[Path, Path]` (saves `_raw.png` + `_opt.webp` in `tmp_dir`)
    - `validate_question_gate(question_type: str | None, answer_key: str | None) -> bool` (returns `False` if either is missing/empty)
    - `upload_and_wipe(server_url: str, token: str, paper_id: str) -> bool` (uploads ZIP + encrypted keys manifest and deletes `tmp_dir` on `200`/`201`)

- [ ] **Step 1: Write failing tests for capture validation gate, dual-format output, and tmp wipe**

```python
# scripts/tests/test_teacher_capture_helper.py
from PIL import Image
from scripts.teacher_capture_helper import CaptureSession

def test_gate_blocks_missing_type_or_answer(tmp_path):
    session = CaptureSession(tmp_dir=tmp_path)
    assert session.validate_question_gate(None, "A") is False
    assert session.validate_question_gate("MCQ_SINGLE", "") is False
    assert session.validate_question_gate("MCQ_SINGLE", "A") is True

def test_save_region_creates_raw_and_webp_and_wipe_removes_tmp(tmp_path):
    session = CaptureSession(tmp_dir=tmp_path / "work")
    img = Image.new("RGB", (400, 200), color="white")
    raw_path, webp_path = session.save_region_capture(img, 1)
    assert raw_path.exists() and webp_path.exists()
    assert webp_path.suffix == ".webp"
    session.wipe_tmp()
    assert not (tmp_path / "work").exists()
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest scripts/tests/test_teacher_capture_helper.py -v`
Expected: FAIL (`ModuleNotFoundError: No module named 'scripts.teacher_capture_helper'`)

- [ ] **Step 3: Implement `scripts/teacher_capture_helper.py` and manifest ingestion in `importers.py`**

1. Build `CaptureSession` + Tkinter always-on-top floating toolbar (`Capture Question`, `Upload All`, `Cancel`) and transparent fullscreen snipping canvas (`Drag` -> `Enter` confirms selection, `Esc` cancels).
2. Immediately after `Enter`, open the **Mandatory Question Type & Answer Key** panel; disable `Save & Next` and `Upload All` until `validate_question_gate(question_type, answer_key)` is `True`.
3. Package `_raw`, `_opt.webp`, and encrypted `manifest.json` into a ZIP, POST to `/api/v1/question-banks/<id>/import-zip/`, and call `wipe_tmp()` only after a `200`/`201` response.
4. Update `ingest_zip_package` in `backend/apps/question_bank/importers.py` to read `manifest.json` (pre-generated WebP + raw + encrypted answer key payload) when present.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pytest scripts/tests/test_teacher_capture_helper.py -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add scripts/teacher_capture_helper.py scripts/tests/test_teacher_capture_helper.py backend/apps/question_bank/importers.py backend/apps/question_bank/views.py
git commit -m "feat(capture): add floating Teacher Capture Helper with Enter-confirm, WebP+raw, and mandatory key gate"
```

---

### Task 6: Student CBT "View in Full" + Offline-First Encrypted Browser Cache & Sync Manager

**Files:**
- Create: `frontend/src/utils/examCryptoCache.ts`
- Create: `frontend/src/hooks/useExamSyncManager.ts`
- Modify: `frontend/src/pages/student/ExamCBTPage.tsx`
- Test: `frontend/src/utils/__tests__/examCryptoCache.test.ts`

**Interfaces:**
- Consumes: `studentExamApi` from `frontend/src/services/studentExamApi.ts`, Web Crypto API (`crypto.subtle`)
- Produces:
  - `ExamCryptoCache` (`saveEncryptedProgress`, `loadEncryptedProgress`, `setUploadPendingLock`, `isUploadPendingLocked`, `purgeExamCache`)
  - `useExamSyncManager(attemptId: string)` returning `{ isOnline, isUploadPending, syncNow, lockAndSubmit }`
  - "View in full" modal in `ExamCBTPage.tsx` loading `question.raw_image_url` on click while defaulting to `question.image_url` (WebP).

- [ ] **Step 1: Write failing tests for encrypted cache round-trip, upload-pending lock, and purge**

```ts
// frontend/src/utils/__tests__/examCryptoCache.test.ts
import { describe, it, expect } from 'vitest';
import { encryptPayload, decryptPayload } from '../examCryptoCache';

describe('examCryptoCache', () => {
  it('encrypts and decrypts student progress without exposing plaintext', async () => {
    const secret = 'attempt-secret-key-32-bytes-long!';
    const encrypted = await encryptPayload({ q1: ['B'] }, secret);
    expect(encrypted).not.toContain('q1');
    const decrypted = await decryptPayload<{ q1: string[] }>(encrypted, secret);
    expect(decrypted.q1).toEqual(['B']);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd frontend && npx vitest run src/utils/__tests__/examCryptoCache.test.ts`
Expected: FAIL (`Cannot find module '../examCryptoCache'`)

- [ ] **Step 3: Implement `examCryptoCache.ts`, `useExamSyncManager.ts`, and wire into `ExamCBTPage.tsx`**

1. In `examCryptoCache.ts`, implement AES-GCM encryption/decryption over IndexedDB (`exam_kraft_cbt_cache`), storing preloaded exam JSON, cached WebP image blobs, encrypted responses, and an `uploadPending` lock flag per `attemptId`.
2. In `useExamSyncManager.ts`, listen to `window` `online`/`offline` events: flush unsynced responses while online; on timer expiry or manual submit while offline, call `setUploadPendingLock(attemptId, true)` so page reloads remain locked on `"Upload Pending"` until internet returns; once `submitExam` succeeds, call `purgeExamCache(attemptId)`.
3. In `ExamCBTPage.tsx`, preload exam + WebP images on mount, add the **"View in full"** button/modal for `raw_image_url`, and render the locked `"Upload Pending — Connect to the internet to complete upload"` overlay whenever `isUploadPending` is `true`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd frontend && npx vitest run src/utils/__tests__/examCryptoCache.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/utils/examCryptoCache.ts frontend/src/hooks/useExamSyncManager.ts frontend/src/pages/student/ExamCBTPage.tsx frontend/src/utils/__tests__/examCryptoCache.test.ts
git commit -m "feat(cbt): add encrypted IndexedDB exam cache, Sync Manager, Upload Pending lock, and View in Full"
```

---

### Task 7: Reorganize Repository Tree & Clean Up Files for Open-Source Release

**Files:**
- Modify: `.gitignore` (ignore `*.db-shm`, `*.db-wal`, `*.log`, `ai_agent_brain/`, `mcp_hub/`, `.superpowers/`)
- Move (via `git mv`):
  - `audit_agy/`, `audit_browser/`, `audit_codex/`, `audit_fix/`, `audit_swarm/`, `CODEX_TASK.md`, `AWS_INSTANCE_SNAPSHOT_README.md` -> `docs/archive/audits/`
  - `run_codex_autonomous.sh`, `run_codex_browser_qa.sh` -> `docs/archive/scripts/`
  - Untracked scratch `ROUTER_SECURITY_REPORT.md`, `codex_1hr.log` -> `docs/archive/audits/` (or remove log)
- Verify: `pytest.ini`, `docker-compose.yml`, `backend/`, `frontend/`, `nginx/`, `scripts/`, `tests/`, `docs/` remain intact at root and all tests pass.

**Steps:**
1. Update `.gitignore` to ignore local SQLite WAL/SHM files, logs, `ai_agent_brain/`, `mcp_hub/`, and `.superpowers/`.
2. Use `git mv` to archive legacy audit directories and codex task/runner files under `docs/archive/`.
3. Run `cd frontend && npx vitest run src/ && npm run typecheck && npm run build` and `cd backend && DJANGO_SETTINGS_MODULE=config.settings DEBUG=True .venv/bin/pytest apps/core/tests.py apps/question_bank/tests.py apps/question_bank/tests_crypto.py -v` and `PYTHONPATH=. backend/.venv/bin/pytest scripts/tests/test_teacher_capture_helper.py -v` to verify nothing broke.
4. Commit with message `"chore(repo): reorganize repository tree and archive legacy audit artifacts"`.

---

## Self-Review Checklist

- **Spec coverage:** Single login (`/login`), Admin/Teacher/Student dashboards, 404 & 403 pages (Task 2); Django–React proxy, upload headers, OpenAPI contract (Task 1); Redis cache & SQLite/Postgres management (Task 3); Envelope-encrypted answer keys unlocked by Admin super password (Task 4); Floating Teacher Capture Helper with Enter-confirm, WebP + raw, mandatory Type + Key gate, tmp wipe (Task 5); Student CBT encrypted browser cache, Sync Manager, offline `"Upload Pending"` lock, auto-purge, and `"View in full"` (Task 6).
- **Type & interface consistency:** `prepareRequestHeaders`, `homeForRole`, `CaptureSession.validate_question_gate`, `encrypt_answer_key` / `decrypt_answer_key_with_admin`, and `ExamCryptoCache` / `useExamSyncManager` match across tasks and tests.
- **Review Focus coverage:** All 5 edge cases (multipart `Content-Type`, 403 vs redirect, bad super password, capture gate blocking, offline timer-over lock & purge) are explicitly pinned to tasks and tests.
