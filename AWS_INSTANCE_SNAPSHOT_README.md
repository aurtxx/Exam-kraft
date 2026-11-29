# AWS EC2 Instance Snapshot & Architecture README

This document records the configuration of the ExamKraft staging/testing EC2 instance in `ap-south-1` (Mumbai) prior to its termination, so it can be recreated cleanly in `us-east-1` or any other region.

## 1. Instance & Storage Details (Terminated)
- **Region:** `ap-south-1` (Mumbai)
- **Instance ID:** `i-02447ae6da20c8014`
- **Instance Type:** `t3.micro` (2 vCPUs, 1 GB RAM)
- **EBS Volume:** `vol-0870547a6aae428d7` — 25 GB `gp3` SSD
- **Swapfile:** 2 GB `/swapfile` configured on Ubuntu to support Docker builds and Celery workers on 1 GB RAM
- **Security Group:** `examkraft-sg` (`sg-005915532c2d7a7c4`) — Ports `22` (SSH), `80` (HTTP), `443` (HTTPS) open
- **Key Pair:** `examkraft-key.pem` (stored locally at `~/.ssh/examkraft-key.pem`)

## 2. Deployed Docker Compose Stack
- **PostgreSQL 16 Alpine** (primary database)
- **Redis 7 Alpine** (cache & Celery broker)
- **Daphne ASGI** (Django REST backend)
- **Celery Worker & Celery Beat** (async tasks & scheduling)
- **React Vite Frontend**
- **Nginx Reverse Proxy** (bound to `80:80`, `ALLOWED_HOSTS: "*"`)

## 3. How to Recreate in a New Region (e.g., `us-east-1`)
1. Launch a `t3.micro` (or `t4g.micro` ARM) Ubuntu 24.04 LTS instance with 20–25 GB `gp3` EBS storage and ports 22, 80, 443 open.
2. Add a 2 GB swapfile if using a 1 GB RAM instance:
   ```bash
   sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
   ```
3. Install Docker & Docker Compose, clone this repository, and run:
   ```bash
   docker compose up -d --build
   ```
4. Run migrations and seed data if needed.
