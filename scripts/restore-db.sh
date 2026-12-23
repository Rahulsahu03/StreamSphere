#!/usr/bin/env bash
set -euo pipefail

BACKUP_FILE="${1:?Usage: restore-db.sh <path-to-backup.sql.gz>}"
: "${DATABASE_URL:?DATABASE_URL must be set}"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "Backup file not found: $BACKUP_FILE"
  exit 1
fi

echo "Restoring ${BACKUP_FILE} into ${DATABASE_URL}..."
gunzip -c "$BACKUP_FILE" | psql "$DATABASE_URL"
echo "Restore complete. Running validation query..."
psql "$DATABASE_URL" -c "SELECT count(*) AS contents_count FROM contents;"
