# Exam-Kraft Backend Hardening, LAN/WAN Docker Edition & Material Themes

**Date:** 2026-12-04  
**Status:** Draft (Pending User Approval)

---

## 1. Intent & Why

Real-world deployment of a Django Channels + Celery + Redis + PostgreSQL + React/Vite CBT app hits four classic failure modes: broken WebSocket proxying behind Nginx, thundering-herd DB/network spikes when hundreds of students start or reconnect together, post-deadline grace-window submission bugs, and external CDN/CORS failures in air-gapped institute LANs or router port-forwarded WAN setups.

This design hardens the backend & Nginx, adds a single-command **LAN/WAN Docker edition** (`docker-compose.lan.yml` + `scripts/lan_up.sh`), and adds **Material Color Theme Modes + High-Contrast Toggle** in the frontend.

---

## 2. Scope & Deliverables

### A. Backend & Nginx Hardening
1. **Fix Server-Authoritative Grace-Window Submit (`backend/apps/engine/`):** Fix `test_submit_attempt_derives_status_server_authoritatively` so a `MANUAL_SUBMIT` inside `[server_deadline, hard_deadline]` derives `AttemptStatus.AUTO_SUBMITTED`.
2. **Redis Read-Through Exam Delivery Cache (`backend/apps/examinations/` & `engine/`):** Cache serialized exam metadata + question delivery payload in `django.core.cache` (Redis) with short TTL and invalidation on question/exam edits so 200+ concurrent exam starts hit Redis instead of PostgreSQL.
3. **Nginx Host Header, WebSocket & Timeout Fix (`nginx/nginx.conf`):** Move `proxy_set_header Host $host` (and `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`) inside each `location` block (or `proxy_params`) so `proxy_set_header Connection ""` no longer drops `$host` (which caused `DisallowedHost: 'backend:8000'` on EC2), and add dedicated `location /ws/` with `Upgrade $http_upgrade`, `Connection "upgrade"`, and `proxy_read_timeout 86400s` / `proxy_send_timeout 86400s`.
4. **LAN/WAN Host & Origin Flexibility (`backend/config/settings.py`):** When `LAN_MODE=1`, allow wildcard/LAN/router-forwarded `ALLOWED_HOSTS` (`*` or `LAN_SUBNET` / `PUBLIC_HOST`) and dynamic `CORS_ALLOW_ALL_ORIGINS = True` (or `CORS_ALLOWED_ORIGIN_REGEXES` for RFC1918 LAN IPs + `PUBLIC_HOST`) so any institute LAN IP or router DDNS/port-forward works out of the box.

### B. LAN/WAN-Only Docker Edition
1. **`docker-compose.lan.yml` & `scripts/lan_up.sh`:** Self-contained Compose file binding Nginx on `0.0.0.0:${PORT:-80}` with `LAN_MODE=1`, auto-detecting the host's LAN IP (`ipconfig`/`hostname -I`) and printing both the **LAN URL** (`http://<LAN_IP>/`) and **Router WAN Port-Forward instructions** (`PUBLIC_HOST`).
2. **Zero External CDN Dependencies (`frontend/index.html`):** Remove blocking `fonts.googleapis.com` `<link>` (or load async/non-blocking with full local system-ui + monospace fallback) so air-gapped labs never stall on font requests.

### C. Frontend Sync & Material Theme System
1. **Jittered Exponential Backoff (`frontend/src/hooks/useExamSyncManager.ts`):** Add randomized jittered backoff (`min(30000, 1000 * 2^attempt) + random(0..1000)ms`) on reconnect/sync retries to prevent reconnect storms.
2. **Material Colors Theme Modes + High-Contrast Toggle (`frontend/src/context/ThemeContext.tsx`, `Header.tsx`, `ExamCBTPage.tsx`):**
   - 3 Material palettes via CSS variables: **Material Cobalt** (default `#2563EB`), **Material Teal** (`#0D9488`), **Material Indigo/Deep Purple** (`#4F46E5`).
   - **High-Contrast Mode Toggle** (`hc` class on `<html>`): switches surfaces to stark `#FFFFFF` / `#000000` with `2px` high-contrast borders and `#1D4ED8` / `#DC2626` / `#15803D` signals for low-end lab monitors and accessibility.
   - Persisted in `localStorage`.

---

## 3. Verification

- Backend: `test_submit_attempt_derives_status_server_authoritatively` passes (`pytest apps/engine/tests/test_engine.py -v`), plus Redis exam-cache test & `LAN_MODE=1` settings test.
- Frontend: `ThemeContext` + jittered backoff Vitest unit tests, `npm run typecheck`, `npm run build`.
- Load/Response Check: Run load test against the live EC2 instance (`54.198.114.68`) and report latency, RPS, and error rate.
