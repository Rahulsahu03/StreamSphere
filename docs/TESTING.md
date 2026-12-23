# StreamSphere Testing Guide

## Test Suites
1. **Shared RBAC & Schema Unit Tests** (`packages/shared`): `npm run test --workspace=@streamsphere/shared`
2. **API Security, Playback & Incident Regression Tests** (`apps/api`, Vitest + Supertest): `npm run test --workspace=@streamsphere/api`
3. **BullMQ Worker Unit Tests** (`apps/worker`): `npm run test --workspace=@streamsphere/worker`
4. **Frontend Component Tests** (`apps/web`, Vitest + React Testing Library): `npm run test --workspace=@streamsphere/web`
5. **Python Media Processing Tests** (`services/media-processing`): `pytest services/media-processing/tests -c services/media-processing/pytest.ini -v`
6. **Python Recommendations & Analytics Tests** (`services/recommendations`): `pytest services/recommendations/tests -c services/recommendations/pytest.ini -v`
7. **Playwright E2E Suite** (`tests/e2e/streamsphere.spec.ts`): `npx playwright test` (requires running web + api + seeded DB).

Evidence logs from executed test runs are stored in `docs/evidence/`.
