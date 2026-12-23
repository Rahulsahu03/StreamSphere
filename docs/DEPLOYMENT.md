# StreamSphere Deployment Guide

## Production Checklist
1. Set `NODE_ENV=production` and `ENABLE_DEMO_ACCOUNTS=false`.
2. Generate strong 32+ char secrets for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `PLAYBACK_TOKEN_SECRET`, `INTERNAL_SERVICE_SECRET`, and `PAYMENT_WEBHOOK_SECRET`.
3. Provision managed PostgreSQL 16 (private VPC, SSL required) and Redis 7.
4. Provision private S3/MinIO bucket (block all public access).
5. Configure DNS `A`/`CNAME` records pointing to the Nginx reverse proxy with Let's Encrypt / TLS termination (HTTPS on port 443).

## Exact Deployment Commands
```bash
# 1. Build and start containers
docker compose up --build -d

# 2. Run database migrations
docker compose exec api npm run db:migrate --workspace=@streamsphere/database

# 3. Verify health & readiness
curl -f http://localhost/health
curl -f http://localhost:4000/ready
```

## Backup & Restore
```bash
# Backup
DATABASE_URL="postgresql://..." ./scripts/backup-db.sh

# Restore & validate
DATABASE_URL="postgresql://..." ./scripts/restore-db.sh ./backups/streamsphere_YYYYMMDD_HHMMSS.sql.gz
```

## Rollback Procedure
1. Tag previous known-good Docker images before deploying.
2. If a release fails health checks, revert `docker-compose.yml` image tag and run `docker compose up -d`.
3. Restore pre-deployment database backup if a destructive migration occurred.
