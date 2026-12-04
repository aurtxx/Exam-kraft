# Exam-Kraft — Windows 10/11 Docker Desktop & LAN/WAN Guide

Run the full **Exam-Kraft** stack (PostgreSQL 16, Redis 7, Django 5 + Daphne ASGI, Celery, React, and Nginx) on Windows in minutes.

## Prerequisites
1. Install **[Docker Desktop for Windows](https://www.docker.com/products/docker-desktop/)** (enable WSL 2 backend during setup).
2. Ensure Docker Desktop is **running** (whale icon steady in the system tray).

## Quick Start (1-Click Batch or PowerShell)
1. Extract the Windows release ZIP (or clone `https://github.com/aurtxx/Exam-kraft.git`).
2. Double-click **`scripts\windows\start_exam_kraft.bat`** (or right-click **`scripts\windows\start_exam_kraft.ps1`** → *Run with PowerShell*).
3. Wait for the first build (~2–4 minutes), then open **`http://localhost/`** in your browser.

## Exposing on Institute LAN / Router WAN
To let student PCs on the same Wi-Fi/LAN (or external WAN via router port forwarding) connect to your Windows host:
1. Open **PowerShell as Administrator** and allow TCP Port 80 through Windows Defender Firewall:
   ```powershell
   netsh advfirewall firewall add rule name="Exam-Kraft HTTP" dir=in action=allow protocol=TCP localport=80
   ```
2. Students on the LAN open `http://<YOUR_WINDOWS_LAN_IP>/` (printed by `start_exam_kraft.ps1`).
3. For external WAN access, forward **External Port 80 → `<YOUR_WINDOWS_LAN_IP>:80`** on your router.

## Default Demo Credentials
| Role | Username | Password |
|---|---|---|
| SuperAdmin | `superadmin@exam-kraft.local` | `Admin@123456` |
| OrgAdmin | `orgadmin@exam-kraft.local` | `OrgAdmin@123456` |
| Teacher | `faculty@exam-kraft.local` | `Faculty@123456` |
| Student | `student@exam-kraft.local` | `Student@123456` |
