# StreamSphere — Video Content, Playback Entitlements & Subscription Platform

StreamSphere is a full-stack OTT streaming platform built as a modular monorepo with Next.js App Router, Express.js REST API, BullMQ workers, PostgreSQL + Prisma ORM, Redis, and two Python FastAPI microservices (Media Processing & Recommendations/Analytics).

## Architecture Overview
- **Frontend (`apps/web`)**: Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, TanStack Query, React Hook Form + Zod, `hls.js`.
- **Core API (`apps/api`)**: Express.js + TypeScript (`/api/v1`), Argon2, JWT + Refresh Token Rotation, RBAC, Protected Media Gateway, OpenAPI/Swagger (`/api/v1/docs`).
- **Workers (`apps/worker`)**: BullMQ workers for idempotent media job orchestration.
- **Python Media Processing (`services/media-processing`)**: FastAPI + FFmpeg/FFprobe (with clearly labeled mock mode fallback).
- **Python Recommendations (`services/recommendations`)**: FastAPI deterministic personalized ranking & viewing analytics.
- **Database (`packages/database`)**: PostgreSQL + Prisma ORM (25+ models, minor-unit pricing, transactions, audit logs).

## Quick Start (Local Development)

1. **Environment Setup**:
   ```bash
   cp .env.example .env
   npm install
   ```

2. **Start Infrastructure (PostgreSQL, Redis, MinIO)**:
   ```bash
   docker compose up -d postgres redis minio
   ```

3. **Generate Client, Run Migrations & Seed Data**:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

4. **Start Services**:
   ```bash
   npm run dev:api
   npm run dev:worker
   npm run dev:web
   uvicorn app.main:app --app-dir services/media-processing --port 8001
   uvicorn app.main:app --app-dir services/recommendations --port 8002
   ```

5. **Docker Full Stack Startup**:
   ```bash
   docker compose up --build -d
   ```

6. **Run All Tests**:
   ```bash
   npm run typecheck
   npm run test:unit
   pytest services/media-processing/tests -c services/media-processing/pytest.ini -v
   pytest services/recommendations/tests -c services/recommendations/pytest.ini -v
   ```

## Local URLs
- **Frontend**: `http://localhost:3000`
- **Backend API**: `http://localhost:4000/api/v1`
- **Swagger / OpenAPI**: `http://localhost:4000/api/v1/docs`
- **Media Processing FastAPI**: `http://localhost:8001/docs`
- **Recommendations FastAPI**: `http://localhost:8002/docs`

## Documentation Index
- [Architecture & Flows](docs/ARCHITECTURE.md)
- [Database Schema & ER Diagram](docs/DATABASE.md)
- [Playback Security & CDN Limitations](docs/PLAYBACK_SECURITY.md)
- [Deployment & Backup/Restore](docs/DEPLOYMENT.md)
- [Demo Guide & Credentials](docs/DEMO_GUIDE.md)
- [Assessment Matrix (01–15)](docs/ASSESSMENT_MATRIX.md)
