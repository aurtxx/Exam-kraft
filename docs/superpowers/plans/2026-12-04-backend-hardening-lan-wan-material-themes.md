# Backend Hardening, LAN/WAN Docker Edition & Material Themes Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the engine grace-window submit bug, add Redis exam delivery caching, fix Nginx `Host` & `/ws/` proxying, add a zero-internet LAN/WAN Docker profile (`docker-compose.lan.yml`), add jittered backoff to frontend sync, and add Material color themes + High-Contrast toggle.

**Architecture:** Fix `submit_attempt` in `backend/apps/engine/services.py` so submissions after `server_deadline` derive `AUTO_SUBMITTED`. Add Redis read-through caching for exam question delivery, fix `nginx/nginx.conf` per-location `proxy_set_header Host $host` + `/ws/` upgrade, add `LAN_MODE=1` in `settings.py` + `docker-compose.lan.yml`, add jittered exponential backoff to `useExamSyncManager.ts`, and implement a CSS-variable `ThemeProvider` (3 Material palettes + High-Contrast toggle).

**Architecture Diagram:**

```mermaid
graph TD
    subgraph "LAN / WAN Access (Task 2)"
        CLIENT["Student / Teacher Browser"] --> NGINX["Nginx (:80 / :443) + Host + /ws/ Upgrade"]
        NGINX --> DJ["Django + Daphne ASGI (LAN_MODE=1)"]
        DJ --> REDIS["Redis (Read-Through Exam Cache + Channels)"]
        DJ --> PG["PostgreSQL"]
    end

    subgraph "Frontend Resilience & Themes (Task 3)"
        CLIENT --> SYNC["useExamSyncManager (Jittered Backoff)"]
        CLIENT --> THEME["ThemeContext (Cobalt / Teal / Indigo + High-Contrast)"]
    end
```

**Tech Stack:** Django 5, DRF, Channels/Daphne, Redis, PostgreSQL, Nginx, Docker Compose, React 18, TypeScript, Vite 5, Tailwind CSS, Vitest, pytest.

**Spec:** [`docs/superpowers/specs/2026-12-04-backend-hardening-lan-wan-material-themes-design.md`](file:///Users/aurtx/teamwork_projects/ezexam_reconstruction/docs/superpowers/specs/2026-12-04-backend-hardening-lan-wan-material-themes-design.md)

---

## Global Constraints

- Preserve all existing security, vault crypto, and CBT `ExamCryptoCache` invariants.
- `LAN_MODE=1` must work without external internet (`fonts.googleapis.com` must not block rendering).
- Keep `DEBUG=False` SQLite guard intact in production.

## Review Focus

1. **Nginx dropping `$host` header:** Any `location` block that sets `proxy_set_header` must explicitly include `Host $host` so Django never sees `Host: backend:8000`.
2. **Stale Redis exam cache after teacher edit:** Editing/importing questions in a bank or updating an exam must invalidate or version the cached delivery key.
3. **Thundering herd on reconnect:** `useExamSyncManager` must add randomized jitter (`0..1000ms`) on retry delays.
4. **High-Contrast accessibility:** Toggling High-Contrast (`hc` class on `<html>`) must persist across reloads and remain readable in `ExamCBTPage.tsx`.

---

### Task 1: Backend Grace-Window `AUTO_SUBMITTED` Fix & Redis Exam Delivery Cache

**Files:**
- Modify: `backend/apps/engine/services.py`
- Modify: `backend/apps/examinations/views.py`
- Modify: `backend/apps/question_bank/views.py` (cache invalidation on question/ZIP mutation)
- Test: `backend/apps/engine/tests/test_engine.py` (existing failing test must pass)
- Test: `backend/apps/examinations/tests_cache.py` (new test for Redis read-through cache hit & invalidation)

**Steps:**
1. Inspect `submit_attempt` in `backend/apps/engine/services.py` (lines 568-660) and fix the status derivation so when `check_now >= attempt.server_deadline` (including inside `[server_deadline, hard_deadline]`), `attempt.status` is set to `AttemptStatus.AUTO_SUBMITTED` and `submission_reason` is `'AUTO_TIMER_EXPIRY'`.
2. Run `cd backend && DJANGO_SETTINGS_MODULE=config.settings DEBUG=True .venv/bin/pytest apps/engine/tests/test_engine.py -k test_submit_attempt_derives_status_server_authoritatively -v` and verify PASS.
3. Add Redis read-through caching (`cache.get` / `cache.set(..., timeout=300)`) keyed by `exam_delivery:{exam_id}:{updated_ts}` (or `exam_delivery:{exam_id}` invalidated on `Question` / `Examination` save) in `examinations/views.py` / `engine/services.py`.
4. Write `backend/apps/examinations/tests_cache.py` verifying cache hit avoids repeated DB queries and invalidation clears stale data; run pytest and verify PASS.
5. Commit: `"fix(engine): derive AUTO_SUBMITTED in grace window and add Redis exam delivery cache"`.

---

### Task 2: Nginx Host/WebSocket Fix, `LAN_MODE` Settings & `docker-compose.lan.yml`

**Files:**
- Modify: `nginx/nginx.conf`
- Modify: `backend/config/settings.py`
- Modify: `docker-compose.yml` (fix nginx healthcheck / port configurability `${HTTP_BIND:-0.0.0.0:80}:80` or keep default safe)
- Create: `docker-compose.lan.yml`
- Create: `scripts/lan_up.sh` (chmod +x)
- Modify: `frontend/index.html` (make Google Fonts non-blocking or remove blocking external stylesheet for air-gapped LAN)
- Test: `backend/apps/core/tests.py` (test `LAN_MODE=1` host/CORS settings)

**Steps:**
1. Write failing test in `backend/apps/core/tests.py` verifying `LAN_MODE=1` allows RFC1918/custom LAN hosts and sets `CORS_ALLOW_ALL_ORIGINS = True` (or regex for LAN/WAN).
2. Fix `nginx/nginx.conf`: include `proxy_set_header Host $host;`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto` inside the `/api/...` location block, and add `location /ws/` with `Upgrade $http_upgrade`, `Connection "upgrade"`, `proxy_read_timeout 86400s`, `proxy_send_timeout 86400s`.
3. Update `backend/config/settings.py` for `LAN_MODE=1` (`ALLOWED_HOSTS = ['*']`, `CORS_ALLOW_ALL_ORIGINS = True`, `CSRF_TRUSTED_ORIGINS` including `PUBLIC_HOST` / LAN).
4. Create `docker-compose.lan.yml` (exposes `0.0.0.0:${PORT:-80}:80`, sets `LAN_MODE=1`) and `scripts/lan_up.sh` (auto-detects LAN IP, creates `.env.lan` if missing, runs `docker compose -f docker-compose.yml -f docker-compose.lan.yml up -d --build`, prints LAN URL + router port-forwarding instructions for WAN).
5. Update `frontend/index.html` so fonts do not block air-gapped rendering.
6. Run `cd backend && DJANGO_SETTINGS_MODULE=config.settings DEBUG=True .venv/bin/pytest apps/core/tests.py -v` and `cd frontend && npm run build`; verify PASS.
7. Commit: `"feat(deploy): fix Nginx Host/WS headers and add LAN/WAN Docker edition"`.

---

### Task 3: Frontend Jittered Sync Backoff & Material Color Themes + High-Contrast Toggle

**Files:**
- Create: `frontend/src/context/ThemeContext.tsx`
- Modify: `frontend/src/index.css` (Material Cobalt / Teal / Indigo CSS vars + `.hc` high-contrast overrides)
- Modify: `frontend/src/App.tsx` (wrap with `ThemeProvider`)
- Modify: `frontend/src/components/layout/Header.tsx` (add compact Material theme selector + High-Contrast toggle)
- Modify: `frontend/src/pages/student/ExamCBTPage.tsx` (add High-Contrast toggle in CBT bar)
- Modify: `frontend/src/hooks/useExamSyncManager.ts` (add `computeJitteredBackoffMs(attempt)` with randomized jitter)
- Test: `frontend/src/utils/__tests__/syncBackoffAndTheme.test.ts`

**Steps:**
1. Write failing tests in `frontend/src/utils/__tests__/syncBackoffAndTheme.test.ts` testing `computeJitteredBackoffMs` bounds (`1000..31000ms` with jitter) and `MATERIAL_THEMES` (`cobalt`, `teal`, `indigo`).
2. Implement `ThemeContext.tsx` (`theme`: `'cobalt' | 'teal' | 'indigo'`, `highContrast: boolean`, persisted in `localStorage`, applying `data-theme` and `.hc` on `document.documentElement`).
3. Add CSS variable overrides in `frontend/src/index.css` for Material palettes and `.hc` high-contrast mode.
4. Wire `ThemeProvider` in `App.tsx`, theme/HC switcher in `Header.tsx`, HC toggle in `ExamCBTPage.tsx`, and `computeJitteredBackoffMs` in `useExamSyncManager.ts`.
5. Run `cd frontend && npx vitest run src/ && npm run typecheck && npm run build`; verify PASS.
6. Commit: `"feat(ui): add jittered sync backoff, Material theme modes, and High-Contrast toggle"`.
