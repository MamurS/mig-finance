-- ============================================================
-- MIG Finance · Migration 003 · Hardening
-- Makes the rules stated in 001/002 actually hold in the database.
-- ============================================================

-- 1. post_event is "called by API; never from frontend". Postgres grants
--    EXECUTE to PUBLIC by default, which on Supabase means anyone holding the
--    anon key could post entries (including is_demo = false) over RPC.
REVOKE EXECUTE ON FUNCTION post_event(TEXT, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, NUMERIC, CHAR, NUMERIC, JSONB, BOOLEAN)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION post_event(TEXT, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, NUMERIC, CHAR, NUMERIC, JSONB, BOOLEAN)
  TO service_role;

REVOKE EXECUTE ON FUNCTION validate_entry_balance(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION validate_entry_balance(UUID) TO authenticated, service_role;

-- SECURITY DEFINER functions must pin search_path.
ALTER FUNCTION post_event(TEXT, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, NUMERIC, CHAR, NUMERIC, JSONB, BOOLEAN)
  SET search_path = public;
ALTER FUNCTION validate_entry_balance(UUID) SET search_path = public;

-- 2. Debit = credit, enforced at COMMIT for every entry no matter who wrote it.
--    Deferred, so lines can be inserted one by one inside a transaction.
CREATE OR REPLACE FUNCTION check_entry_balance()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  PERFORM validate_entry_balance(NEW.entry_id);
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_journal_lines_balance
  AFTER INSERT ON journal_lines
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION check_entry_balance();

-- 3. Append-only journal: no UPDATE or DELETE, even for service_role.
--    Corrections are storno entries.
CREATE OR REPLACE FUNCTION forbid_journal_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not allowed, post a storno entry instead', TG_TABLE_NAME, TG_OP;
END;
$$;

CREATE TRIGGER trg_journal_entries_append_only
  BEFORE UPDATE OR DELETE ON journal_entries
  FOR EACH ROW EXECUTE FUNCTION forbid_journal_mutation();

CREATE TRIGGER trg_journal_lines_append_only
  BEFORE UPDATE OR DELETE ON journal_lines
  FOR EACH ROW EXECUTE FUNCTION forbid_journal_mutation();
