#!/usr/bin/env bash
# Applies migrations + seed to a THROWAWAY local Postgres database and checks
# the Phase 1 done criteria. Never point this at Supabase or any shared DB:
# it drops and recreates the database named below.
#
#   PGHOST=localhost PGUSER=postgres scripts/verify_db.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=mig_finance_verify
q() { psql -X -v ON_ERROR_STOP=1 -qAt -d "$DB" "$@"; }

psql -X -q -d postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
# Roles that Supabase provides out of the box
psql -X -q -d postgres <<'SQL'
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon')          THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role')  THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $$;
SQL
for f in supabase/migrations/*.sql supabase/seed.sql; do q -f "$f" >/dev/null; done
q -c "GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
      GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;"

fail=0
check() { # name, actual, expected
  if [ "$2" = "$3" ]; then echo "PASS  $1"; else echo "FAIL  $1 (got '$2', want '$3')"; fail=1; fi
}
raises() { # name, sql, expected message fragment
  local out; out=$(psql -X -qAt -d "$DB" -c "$2" 2>&1 || true)
  if grep -q "$3" <<<"$out"; then echo "PASS  $1"; else echo "FAIL  $1: $out"; fail=1; fi
}

check "12 tables, all with RLS" \
  "$(q -c "SELECT count(*) FILTER (WHERE relrowsecurity) || '/' || count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'")" "12/12"
check "7 seeded entries (6 events + 1 storno), all demo" \
  "$(q -c "SELECT count(*) || '/' || count(*) FILTER (WHERE is_demo) FROM journal_entries")" "7/7"
check "14 lines, all demo" \
  "$(q -c "SELECT count(*) || '/' || count(*) FILTER (WHERE is_demo) FROM journal_lines")" "14/14"
check "ledger balances" \
  "$(q -c "SELECT sum(amount_uzs) FILTER (WHERE side='debit') = sum(amount_uzs) FILTER (WHERE side='credit') FROM journal_lines")" "t"
check "duplicate external_id is a no-op" \
  "$(q -c "SELECT post_event('TCI-POLICY-2024-001-PREMIUM','MANUAL','premium_earned','2024-03-15','MIG','TCI','DEMO_POLICYHOLDER_01','TCI-2024-001',50000000,'UZS',1,'{}',true)->>'status'")" "duplicate"
check "still 7 entries after duplicate" "$(q -c "SELECT count(*) FROM journal_entries")" "7"
check "unknown event_type -> exception" \
  "$(q -c "SELECT post_event('VERIFY-NO-RULE','MANUAL','mystery_event','2024-07-01','MIG','TCI',NULL,'X-1',100,'UZS',1,'{}',true)->>'status'")" "exception"
check "exception queued, nothing posted" \
  "$(q -c "SELECT (SELECT count(*) FROM exceptions_queue WHERE status='pending') || '/' || (SELECT count(*) FROM journal_entries)")" "1/7"
check "FX event converts to UZS" \
  "$(q -c "SELECT post_event('VERIFY-FX','MANUAL','premium_earned','2024-07-02','MIG','CARGO',NULL,'C-1',1000,'USD',12650.5,'{}',true)->>'status'")
   $(q -c "SELECT DISTINCT amount_uzs FROM journal_lines WHERE contract_ref='C-1'")" "posted
   12650500.00"

ONE_SIDED="BEGIN;
  INSERT INTO journal_entries (id, entity_id, period_id, entry_date, description_ru, description_en)
    SELECT '00000000-0000-0000-0000-000000000001', entity_id, id, '2024-03-31', 'x', 'x' FROM accounting_periods LIMIT 1;
  INSERT INTO journal_lines (entry_id, line_number, account_id, side, amount, amount_uzs)
    SELECT '00000000-0000-0000-0000-000000000001', 1, id, 'debit', 10, 10 FROM accounts LIMIT 1;"
raises "validate_entry_balance raises on unbalanced entry" \
  "$ONE_SIDED SELECT validate_entry_balance('00000000-0000-0000-0000-000000000001'); ROLLBACK;" "is unbalanced"
raises "unbalanced entry cannot be committed" "$ONE_SIDED COMMIT;" "is unbalanced"
raises "journal_lines UPDATE blocked"   "UPDATE journal_lines SET amount = 1"   "append-only"
raises "journal_lines DELETE blocked"   "DELETE FROM journal_lines"             "append-only"
raises "journal_entries DELETE blocked" "DELETE FROM journal_entries"           "append-only"
raises "anon cannot call post_event" \
  "SET ROLE anon; SELECT post_event('A','MANUAL','premium_earned','2024-03-15','MIG',NULL,NULL,'A',1,'UZS',1,'{}',false)" "permission denied"
raises "authenticated cannot call post_event" \
  "SET ROLE authenticated; SELECT post_event('A','MANUAL','premium_earned','2024-03-15','MIG',NULL,NULL,'A',1,'UZS',1,'{}',false)" "permission denied"
check "anon reads nothing"            "$(q -c "SET ROLE anon; SELECT count(*) FROM journal_entries")" "0"
check "authenticated reads journal"   "$(q -c "SET ROLE authenticated; SELECT count(*) FROM journal_entries")" "8"
raises "authenticated cannot insert" \
  "SET ROLE authenticated; INSERT INTO entities (code,name_ru,name_en,name_uz) VALUES ('X','x','x','x')" "row-level security"

# ---- storno
ORIG="(SELECT je.id FROM journal_entries je JOIN source_events se ON se.id = je.source_event_id WHERE se.external_id = 'DMS-POLICY-2024-001-PREMIUM-DUP' AND NOT je.is_storno)"
check "seeded storno mirrors its original" \
  "$(q -c "SELECT string_agg(o.side || '>' || s.side, ',' ORDER BY o.line_number) FROM journal_lines o JOIN journal_entries se ON se.storno_of = o.entry_id JOIN journal_lines s ON s.entry_id = se.id AND s.line_number = o.line_number AND s.account_id = o.account_id AND s.amount_uzs = o.amount_uzs WHERE o.entry_id = $ORIG")" "debit>credit,credit>debit"
check "storno twice is a no-op" "$(q -c "SELECT storno_entry($ORIG, 'again')->>'status'")" "duplicate"
raises "a storno cannot itself be reversed" "SELECT storno_entry((SELECT id FROM journal_entries WHERE is_storno LIMIT 1), 'x')" "itself a storno"
raises "storno needs a reason" "SELECT storno_entry($ORIG, '  ')" "needs a reason"
raises "storno into a closed period is refused" \
  "BEGIN; UPDATE accounting_periods SET status = 'closed' WHERE year = 2024 AND month = 3; SELECT storno_entry((SELECT id FROM journal_entries WHERE entry_date = '2024-03-15'), 'x'); ROLLBACK;" "pass a storno date in an open period"
raises "anon cannot call storno_entry" "SET ROLE anon; SELECT storno_entry($ORIG, 'x')" "permission denied"
raises "authenticated cannot call storno_entry" "SET ROLE authenticated; SELECT storno_entry($ORIG, 'x')" "permission denied"

# ---- trial balance
TB="trial_balance('MIG', '2024-04-01', '2024-06-30')"
check "trial balance: debits equal credits in every column" \
  "$(q -c "SELECT (sum(opening_debit) = sum(opening_credit)) AND (sum(turnover_debit) = sum(turnover_credit)) AND (sum(closing_debit) = sum(closing_credit)) FROM $TB")" "t"
check "trial balance: receivable 1210 opens at 0, closes at 12,000,000 (duplicate netted out by storno)" \
  "$(q -c "SELECT opening_debit || '/' || turnover_debit || '/' || turnover_credit || '/' || closing_debit FROM $TB WHERE code = '1210'")" "0.00/24000000.00/12000000.00/12000000.00"
check "trial balance: cash 1010 carries March receipt as opening balance" \
  "$(q -c "SELECT opening_debit || '/' || closing_debit FROM $TB WHERE code = '1010'")" "50000000.00/26500000.00"
check "trial balance: authenticated can read it" "$(q -c "SET ROLE authenticated; SELECT count(*) > 0 FROM $TB")" "t"
raises "trial balance: anon cannot call it" "SET ROLE anon; SELECT * FROM $TB" "permission denied"

psql -X -q -d postgres -c "DROP DATABASE $DB"
[ $fail = 0 ] && echo "All checks passed." || { echo "Some checks failed."; exit 1; }
