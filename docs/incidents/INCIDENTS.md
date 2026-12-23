# StreamSphere Incident Simulations (Assessment 15)

Reproducible incident regression tests are implemented in `apps/api/src/__tests__/incidents.test.ts`.

## 1. Failed Transcoding Job
- **Symptoms**: `ProcessingJob` enters `FAILED` status; `MediaAsset` stays non-ready.
- **Reproduction**: Send `simulate_failure: true` to `POST /api/v1/process` or inspect seeded failed job in `/ops/jobs`.
- **Root Cause**: Transient FFmpeg exit / timeout.
- **Investigation**: Inspect `ProcessingJob.errorMessage` and `ProcessingJob.logs`.
- **Fix & Recovery**: Media Ops triggers `POST /api/v1/media/jobs/:id/retry` (idempotent, increments `attempts`).
- **Regression Test**: `incidents.test.ts` — *Incident 01*.

## 2. Playback Interruption (Device Revoked Mid-Stream)
- **Symptoms**: Active stream returns `401 TOKEN_REVOKED` on next segment fetch.
- **Reproduction**: Call `DELETE /api/v1/devices/:id` while a `PlaybackSession` is `ACTIVE`, then replay segment URL.
- **Root Cause**: Device revocation cascades to `PlaybackSession.status = REVOKED` and `device.isRevoked = true`.
- **Regression Test**: `incidents.test.ts` — *Incident 02*.

## 3. Entitlement Mismatch
- **Symptoms**: `FREE` tier user receives `403 ENTITLEMENT_REQUIRED` on `PREMIUM` title.
- **Root Cause**: Server-side `TIER_RANK` check in `verifyCurrentEntitlement`.
- **Regression Test**: `incidents.test.ts` — *Incident 03*.

## 4. High CDN / API Latency
- **Symptoms**: Slow upstream Python service or gateway responses.
- **Investigation**: Track `X-Request-Id` across API logs; `fetchWithTimeoutAndRetry` enforces bounded 4s–10s timeouts and deterministic fallbacks (e.g., `/watch/recommendations` falls back to in-process popularity ranking).

## 5. Media Storage Outage
- **Symptoms**: `GET /ready` reports `storage.ok: false` without crashing the API process.
- **Investigation & Recovery**: Restore volume/MinIO service; verify `/ready` returns `storage.ok: true`.
- **Regression Test**: `incidents.test.ts` — *Incident 05*.
