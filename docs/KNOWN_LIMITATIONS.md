# StreamSphere Known Limitations

1. **FFmpeg Availability on Local Windows Host**: FFmpeg is not installed on the local Windows host, so `services/media-processing` runs in its clearly labeled `mock` mode locally (generating valid synthetic `.m3u8`/`.ts`/`.svg` outputs). Inside Docker (`docker/media-processing.Dockerfile`), `ffmpeg` is installed via `apt-get`.
2. **Database & Redis on Local Host**: The local test suite mocks Prisma in `apps/api` and `apps/worker` unit/integration tests so tests run deterministically without requiring a live Postgres/Redis instance. Full Postgres/Redis integration requires starting `docker compose up -d postgres redis` and running `npm run db:migrate && npm run db:seed`.
3. **CDN Edge Revocation**: Stateless CDN signed URLs cannot be revoked at edge POPs without edge KV state; StreamSphere mitigates this with 120s token TTLs and stateful Protected Media Gateway checks.
4. **Live Cloud Deployment**: Deployment configs (`docker-compose.yml`, `nginx.conf`, `.github/workflows/deploy.yml`, `scripts/backup-db.sh`) are prepared and documented, but not deployed to a live cloud VM.
