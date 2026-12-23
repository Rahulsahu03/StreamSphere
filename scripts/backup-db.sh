#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
mkdir -p "$BACKUP_DIR"

: "${DATABASE_URL:?DATABASE_URL must be set}"

OUT_FILE="${BACKUP_DIR}/streamsphere_${TIMESTAMP}.sql.gz"
echo "Backing up PostgreSQL database to ${OUT_FILE}..."
pg_dump "$DATABASE_URL" | gzip > "$OUT_FILE"
echo "Backup complete: $(du -h "$OUT_FILE" | cut -f1)"
