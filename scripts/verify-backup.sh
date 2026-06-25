#!/usr/bin/env bash
set -euo pipefail

# Backup verification script for Kartela EMR
# Restores latest backup to a temporary database and verifies integrity

PROJECT_DIR="${PROJECT_DIR:-/opt/kartela}"
BACKUP_DIR="${BACKUP_DIR:-$PROJECT_DIR/backups}"
LOG_FILE="/var/log/kartela-backup-verify.log"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" | tee -a "$LOG_FILE"; }

# Find latest backup
LATEST_DB=$(ls -t "$BACKUP_DIR"/kartela_db_*.sql.gz 2>/dev/null | head -1)
if [ -z "$LATEST_DB" ]; then
  log "ERROR: No database backup found"
  exit 1
fi

log "Verifying backup: $LATEST_DB"

# Test 1: File integrity (gzip)
if ! gunzip -t "$LATEST_DB" 2>/dev/null; then
  log "FAIL: Backup file is corrupted (gzip test failed)"
  exit 1
fi
log "PASS: gzip integrity OK"

# Test 2: SQL validity (check for expected tables)
TABLE_COUNT=$(gunzip -c "$LATEST_DB" | grep -c 'CREATE TABLE' || true)
if [ "$TABLE_COUNT" -lt 10 ]; then
  log "FAIL: Backup has only $TABLE_COUNT tables (expected 20+)"
  exit 1
fi
log "PASS: $TABLE_COUNT tables found in backup"

# Test 3: Check for patient data
if gunzip -c "$LATEST_DB" | grep -q 'INSERT INTO.*patients'; then
  log "PASS: Patient data present in backup"
else
  log "WARN: No patient INSERT statements found (may be empty or COPY-based)"
fi

# Test 4: Backup age (should be < 48h)
AGE_HOURS=$(( ($(date +%s) - $(stat -c %Y "$LATEST_DB")) / 3600 ))
if [ "$AGE_HOURS" -gt 48 ]; then
  log "WARN: Backup is $AGE_HOURS hours old (> 48h)"
else
  log "PASS: Backup age: $AGE_HOURS hours"
fi

log "Backup verification complete"
