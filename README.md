<div align="center">

# Exam-Kraft

**Open-Source, Post-Quantum-Secured CBT Examination Platform (JEE / NEET / NTA Pattern)**

[![Interactive UI Preview](https://img.shields.io/badge/Interactive%20UI%20Preview-GitHub%20Pages-2563EB?style=for-the-badge)](https://aurtxx.github.io/Exam-kraft/)
[![Live Frontend (Render)](https://img.shields.io/badge/Live%20Frontend-Render.com-16A34A?style=for-the-badge)](https://exam-kraft-frontend.onrender.com)
[![Live Backend API (Render)](https://img.shields.io/badge/Live%20Backend%20API-Render.com-0F172A?style=for-the-badge)](https://exam-kraft-backend.onrender.com/api/v1/health/)
[![Windows Docker Release](https://img.shields.io/badge/Windows%20Docker-Release%20v2.0.0-4F46E5?style=for-the-badge)](https://github.com/aurtxx/Exam-kraft/releases)
[![Deploy to Render](https://img.shields.io/badge/Deploy%20Full%20Stack-Blueprint-0D9488?style=for-the-badge)](https://render.com/deploy?repo=https://github.com/aurtxx/Exam-kraft)

<br/>

<img src="docs/assets/exam-kraft-preview.svg" alt="Exam-Kraft Animated SaaS Preview" width="100%" />

</div>

---

## Why Exam-Kraft?

**Exam-Kraft** is a full-stack, self-hosted Computer-Based Test (CBT) platform built for coaching institutes, universities, and open-source communities running competitive exams.

- **High-Contrast NTA Utility UI:** Alert `#0F172A` command bars, `< 5m` `#DC2626` timer alerts, Material Color themes (`Cobalt`, `Teal`, `Indigo`), and a persistent **High-Contrast Toggle** for low-end lab monitors.
- **Hybrid Post-Quantum Answer-Key Vault (`ML-KEM-768 + RSA-OAEP + AES-256-GCM`):** Teacher answer keys are envelope-encrypted using NIST FIPS 203 **ML-KEM-768** combined with **RSA-OAEP** and **AES-256-GCM**, unlocked in memory only when an Admin enters their Super Password for result evaluation.
- **Offline-First Encrypted CBT Engine:** Preloads exam papers and WebP diagrams into AES-GCM encrypted browser IndexedDB; a jittered-backoff **Sync Manager** prevents reconnect storms and locks offline time-over submissions in **`Upload Pending`** until internet returns, then purges local storage.
- **Teacher Floating Desktop Capture Helper:** Snip questions from PDFs/books (`Enter` to confirm), auto-convert WebP + retain original raw PNG (`View in full`), enforce a mandatory **Question Type + Answer Key** gate, upload encrypted ZIPs, and wipe local `tmp/`.
- **Question Bank Drag-and-Drop + Result PDFs:** Compact/Relaxed density (`10/20/50` per page), live search, drag-and-drop questions directly onto Exam Papers, and **Auto-LaTeX Color-Highlighted Result PDFs** (`Monthly`, `Single Student`, `Selected Students`).
- **Mind Chunk AI Diagnostics:** One-click statistical/anomaly diagnostic bundle (`JSON` + `.md` prompt) for Claude, Gemini, or Codex to diagnose mis-keyed questions, stalled attempts, and infra issues.
- **Cloud or Air-Gapped LAN/WAN Docker:** Deploy to AWS EC2 / Render.com or launch an air-gapped institute LAN server (`./scripts/lan_up.sh`) with zero external CDN dependencies.

---

## Default Demo Credentials (Seeded via `manage.py seed_demo_data`)

Use these accounts on the live EC2 / Render deployment or local dev to test every role and experience the Post-Quantum Vault workflow:

| Role | Username / Email | Password | Portal |
|---|---|---|---|
| **SuperAdmin** | `superadmin@exam-kraft.local` | `Admin@123456` | `/admin-portal` |
| **OrgAdmin** | `orgadmin@exam-kraft.local` | `OrgAdmin@123456` | `/admin-portal` |
| **Teacher (Faculty)** | `faculty@exam-kraft.local` | `Faculty@123456` | `/teacher` |
| **Student (Candidate)** | `student@exam-kraft.local` | `Student@123456` | `/student` |

> **Try Post-Quantum Encryption:** Log in as `orgadmin@exam-kraft.local` → **Settings** → initialize the **Answer Vault** with a Super Password → upload encrypted questions as `faculty@exam-kraft.local` → unlock & evaluate results as Admin in **Examinations**.

---

## Architecture

```mermaid
graph TD
    subgraph "Clients"
        STU["Student Browser (AES-GCM IndexedDB + Jittered Sync)"]
        TCH["Teacher Capture Helper (WebP + Raw + ML-KEM-768)"]
        ADM["Admin Control Tower (Super-Password Unlock + Mind Chunk)"]
    end

    subgraph "Unified Origin (Nginx / Vite)"
        NGX["Nginx (:80 / :443) • Host Header + /ws/ Upgrade + /media/"]
        SPA["React 18 + TypeScript + KaTeX + Material/HC Themes"]
    end

    subgraph "Backend (Django 5 + Daphne ASGI)"
        API["DRF + SimpleJWT + OpenAPI (/api/v1/schema/)"]
        VAULT["Hybrid PQ Vault (ML-KEM-768 + RSA-OAEP + AES-256-GCM)"]
        CACHE["Redis 7 (Read-Through Exam Cache + Channels + Celery)"]
        DB["PostgreSQL 16 (Prod) / SQLite 3 (Local Dev)"]
    end

    STU & TCH & ADM --> NGX
    NGX --> SPA
    NGX --> API
    API --> VAULT
    API --> CACHE
    API --> DB
```

---

## Quick Start

### 1. Deploy Full Stack to Render.com (Free Tier)
1. Fork or connect `https://github.com/aurtxx/Exam-kraft` on [dashboard.render.com](https://dashboard.render.com/).
2. Choose **New → Blueprint**; Render reads [`render.yaml`](render.yaml) and provisions **PostgreSQL**, **Redis**, **Django + Daphne Backend** (auto-migrating and seeding demo users), and **React Frontend**.

### 2. Windows 10/11 Docker Desktop Release
Download **`Exam-Kraft-Windows-Docker.zip`** from [GitHub Releases](https://github.com/aurtxx/Exam-kraft/releases), extract it, and double-click **`scripts\windows\start_exam_kraft.bat`** (see [`docs/WINDOWS_DOCKER_GUIDE.md`](docs/WINDOWS_DOCKER_GUIDE.md)).

### 3. Air-Gapped LAN / Router WAN Docker Edition (Linux / macOS)
```bash
git clone https://github.com/aurtxx/Exam-kraft.git
cd Exam-kraft
./scripts/lan_up.sh
```
`lan_up.sh` auto-detects your host LAN IP, generates `.env.lan`, starts PostgreSQL + Redis + Daphne + Celery + React + Nginx on `0.0.0.0:80`, and prints both your **LAN URL** and **Router WAN Port-Forwarding** instructions.

### 3. Local Development (Backend + Frontend)
```bash
# Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
DEBUG=True python manage.py migrate
DEBUG=True python manage.py seed_demo_data
DEBUG=True python manage.py runserver 0.0.0.0:8000

# Frontend (new terminal)
cd frontend
npm ci
npm run dev
```

### 4. Teacher Desktop Capture Helper
```bash
python scripts/teacher_capture_helper.py --paper-id <UUID> --server http://localhost:8000 --token <JWT>
```

---

## Verification & Testing

- **Backend (`pytest` & Django):**
  - `cd backend && DJANGO_SETTINGS_MODULE=config.settings DEBUG=True .venv/bin/pytest apps/core/tests.py apps/question_bank/ apps/examinations/tests_cache.py apps/analytics/tests_mind_and_export.py apps/engine/tests/test_engine.py -v`
- **Frontend (`Vitest` + `tsc` + `Vite`):**
  - `cd frontend && npx vitest run src/ && npm run typecheck && npm run build`
- **Capture Helper:**
  - `PYTHONPATH=. backend/.venv/bin/pytest scripts/tests/test_teacher_capture_helper.py -v`

---

## License

Open-Source · Non-Commercial. Released for educational and self-hosted institutional use.
