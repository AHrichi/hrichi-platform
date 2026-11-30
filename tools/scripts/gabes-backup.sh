#!/usr/bin/env bash
# Gabes Adventure database backup (architecture review §3.4). Used by
# .github/workflows/gabes-backup.yml; runnable by hand against any copy.
#
#   gabes-backup.sh dump  <db-url> <out.dump>      custom-format pg_dump
#   gabes-backup.sh check <file.dump>              lists it, checks the tables
#   gabes-backup.sh log   <db-url> <key> <bytes>   records a finished backup
#
# The dump holds the `public` schema (the park) and `auth` (the accounts
# staff rows point at). Supabase's own schemas are left out: a restore goes
# into a fresh Supabase project, which has them. Needs pg_dump/pg_restore
# of the server's major version (17).
set -euo pipefail

cmd="${1:-}"
case "$cmd" in
  dump)
    db_url="$2" out="$3"
    pg_dump "$db_url" \
      --format=custom --compress=9 \
      --schema=public --schema=auth \
      --no-owner --no-privileges \
      --file="$out"
    ;;
  check)
    file="$2"
    list="$(pg_restore --list "$file")"
    # Every table the park can't lose must have its data in the archive.
    for table in staff role role_permission activity check_event \
                 checklist_item wind_reading duty; do
      if ! grep -Eq "TABLE DATA public ${table} " <<<"$list"; then
        echo "Missing public.${table} data in ${file}" >&2
        exit 1
      fi
    done
    if ! grep -Eq "TABLE DATA auth users " <<<"$list"; then
      echo "Missing auth.users data in ${file}" >&2
      exit 1
    fi
    echo "OK: ${file} lists every park table and the accounts."
    ;;
  log)
    db_url="$2" key="$3" bytes="$4"
    # psql substitutes :'vars' in what it reads, not in -c: hence stdin.
    psql "$db_url" -v ON_ERROR_STOP=1 -q \
      -v key="$key" -v bytes="$bytes" <<'SQL'
insert into public.backup_log (object_key, size_bytes)
values (:'key', :'bytes'::bigint);
SQL
    ;;
  *)
    echo "usage: $0 dump|check|log ..." >&2
    exit 2
    ;;
esac
