#!/usr/bin/env bash
# Bundles every migration, in order, into supabase/setup-all.sql: one file to paste into the
# Supabase SQL Editor on a brand-new project. Re-run after adding a migration.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/supabase/setup-all.sql"
{
  echo "-- LIMITLINE: the whole database in one file, for a NEW Supabase project."
  echo "-- Paste all of this into Supabase → SQL Editor → New query, then press Run. Run it once only."
  echo "-- Made by scripts/build-setup-sql.sh from supabase/migrations/ (don't edit by hand)."
  for f in "$ROOT"/supabase/migrations/*.sql; do
    echo; echo "-- ===================== $(basename "$f") ====================="
    cat "$f"
  done
} > "$OUT"
echo "wrote $OUT ($(wc -l < "$OUT") lines)"
