#!/usr/bin/env bash
# Applies all migrations to a throwaway local Postgres and runs the access tests.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=${PG_BIN:-/usr/lib/postgresql/16/bin}; DIR=$(mktemp -d)
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
[ "$(id -u)" = 0 ] && chown postgres "$DIR"
run "$BIN/initdb -D $DIR/db -A trust >/dev/null && $BIN/pg_ctl -D $DIR/db -o '-p 55432 -k $DIR' -l $DIR/log start >/dev/null"
trap 'run "$BIN/pg_ctl -D $DIR/db stop >/dev/null"; rm -rf "$DIR"' EXIT
for f in tests/auth_stub.sql migrations/*.sql tests/rls.sql; do
  psql -q -v ON_ERROR_STOP=1 -h "$DIR" -p 55432 -U postgres -d postgres < "$f"
done
echo "ALL DATABASE TESTS PASSED"
