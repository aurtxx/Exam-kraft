#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
BACKEND_DIR="${ROOT_DIR}/backend"

if [[ -x "${BACKEND_DIR}/.venv/bin/python" ]]; then
  PYTHON="${BACKEND_DIR}/.venv/bin/python"
else
  PYTHON="$(command -v python3 || command -v python)"
fi

export DJANGO_SETTINGS_MODULE="${DJANGO_SETTINGS_MODULE:-config.settings}"
if [[ -z "${USE_POSTGRES:-}" && -z "${DB_NAME:-}" && -z "${DEBUG:-}" ]]; then
  export DEBUG="True"
fi

usage() {
  cat <<EOF
Usage: $(basename "$0") <command>

Commands:
  status               Run Django system check and display DB/cache configuration
  backup [dir]         Create a Django dumpdata fixture and native SQLite/PostgreSQL backup
  migrate-to-postgres  Export SQLite data, migrate PostgreSQL schema, and loaddata into Postgres

Environment variables:
  USE_POSTGRES=1, DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT, REDIS_URL, DEBUG
EOF
}

cmd_status() {
  cd "${BACKEND_DIR}"
  echo "==> Running Django system check..."
  "${PYTHON}" manage.py check

  echo "==> Active Database & Cache Status:"
  "${PYTHON}" - <<'PY'
import os
import django

django.setup()
from django.conf import settings
from django.db import connection

db = settings.DATABASES["default"]
cache = settings.CACHES["default"]
print(f"DB Engine:     {db.get('ENGINE')}")
print(f"DB Name:       {db.get('NAME')}")
print(f"Cache Backend: {cache.get('BACKEND')}")
try:
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
        cursor.fetchone()
    print("DB Health:     OK")
except Exception as exc:
    print(f"DB Health:     ERROR ({exc})")
PY

  local sqlite_path="${BACKEND_DIR}/db.sqlite3"
  if [[ -f "${sqlite_path}" ]] && command -v sqlite3 >/dev/null 2>&1; then
    echo "==> SQLite integrity check (${sqlite_path}):"
    sqlite3 "${sqlite_path}" "PRAGMA integrity_check;"
  fi
}

cmd_backup() {
  cd "${BACKEND_DIR}"
  local backup_dir="${1:-${BACKEND_DIR}/backups}"
  local ts
  ts="$(date +%Y%m%d_%H%M%S)"
  mkdir -p "${backup_dir}"

  local fixture_path="${backup_dir}/fixture_${ts}.json"
  echo "==> Exporting Django JSON fixture to ${fixture_path}..."
  "${PYTHON}" manage.py dumpdata \
    --natural-foreign \
    --natural-primary \
    --exclude contenttypes \
    --exclude auth.permission \
    --indent 2 \
    --output "${fixture_path}"

  if [[ "${USE_POSTGRES:-}" == "1" || -n "${DB_NAME:-}" ]]; then
    if command -v pg_dump >/dev/null 2>&1; then
      local pg_dump_path="${backup_dir}/postgres_${ts}.dump"
      echo "==> Running pg_dump to ${pg_dump_path}..."
      PGPASSWORD="${DB_PASSWORD:-postgres}" pg_dump \
        -h "${DB_HOST:-localhost}" \
        -p "${DB_PORT:-5432}" \
        -U "${DB_USER:-postgres}" \
        -d "${DB_NAME:-ezexam}" \
        -F c \
        -f "${pg_dump_path}"
    else
      echo "WARN: pg_dump not found; JSON fixture backup completed at ${fixture_path}."
    fi
  else
    local sqlite_path="${BACKEND_DIR}/db.sqlite3"
    if [[ -f "${sqlite_path}" ]]; then
      local sqlite_backup="${backup_dir}/db_${ts}.sqlite3"
      if command -v sqlite3 >/dev/null 2>&1; then
        echo "==> Creating atomic SQLite backup at ${sqlite_backup}..."
        sqlite3 "${sqlite_path}" ".backup '${sqlite_backup}'"
      else
        echo "==> Copying SQLite database to ${sqlite_backup}..."
        cp "${sqlite_path}" "${sqlite_backup}"
      fi
    fi
  fi

  echo "Backup complete."
}

cmd_migrate_to_postgres() {
  cd "${BACKEND_DIR}"
  local sqlite_path="${BACKEND_DIR}/db.sqlite3"
  if [[ ! -f "${sqlite_path}" ]]; then
    echo "ERROR: SQLite database not found at ${sqlite_path}" >&2
    exit 1
  fi

  local target_db_name="${DB_NAME:-ezexam}"
  local target_db_user="${DB_USER:-postgres}"
  local target_db_password="${DB_PASSWORD:-postgres}"
  local target_db_host="${DB_HOST:-localhost}"
  local target_db_port="${DB_PORT:-5432}"

  local tmp_fixture
  tmp_fixture="$(mktemp "${TMPDIR:-/tmp}/ezexam_sqlite_export_XXXXXX.json")"
  trap 'rm -f "${tmp_fixture}"' EXIT

  echo "==> Step 1/3: Exporting data from SQLite (${sqlite_path})..."
  env -u USE_POSTGRES -u DB_NAME DEBUG="True" "${PYTHON}" manage.py dumpdata \
    --natural-foreign \
    --natural-primary \
    --exclude contenttypes \
    --exclude auth.permission \
    --output "${tmp_fixture}"

  echo "==> Step 2/3: Running migrations on PostgreSQL (${target_db_host}:${target_db_port}/${target_db_name})..."
  USE_POSTGRES=1 \
    DB_NAME="${target_db_name}" \
    DB_USER="${target_db_user}" \
    DB_PASSWORD="${target_db_password}" \
    DB_HOST="${target_db_host}" \
    DB_PORT="${target_db_port}" \
    "${PYTHON}" manage.py migrate --noinput

  echo "==> Step 3/3: Loading exported fixture into PostgreSQL..."
  USE_POSTGRES=1 \
    DB_NAME="${target_db_name}" \
    DB_USER="${target_db_user}" \
    DB_PASSWORD="${target_db_password}" \
    DB_HOST="${target_db_host}" \
    DB_PORT="${target_db_port}" \
    "${PYTHON}" manage.py loaddata "${tmp_fixture}"

  echo "SQLite to PostgreSQL migration completed successfully."
}

if [[ $# -lt 1 ]]; then
  usage
  exit 1
fi

command="$1"
shift

case "${command}" in
  status)
    cmd_status "$@"
    ;;
  backup)
    cmd_backup "$@"
    ;;
  migrate-to-postgres)
    cmd_migrate_to_postgres "$@"
    ;;
  -h|--help|help)
    usage
    ;;
  *)
    echo "ERROR: Unknown command '${command}'" >&2
    usage
    exit 1
    ;;
esac
