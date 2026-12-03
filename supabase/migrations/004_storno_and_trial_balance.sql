-- ============================================================
-- MIG Finance · Migration 004 · Storno + Trial balance
-- ============================================================

-- ----------------------------------------------------------------
-- STORNO (reversal)
-- The journal is append-only, so a wrong entry is corrected by posting
-- its mirror image: same accounts and amounts, debit and credit swapped.
-- ----------------------------------------------------------------

-- An entry can be reversed at most once.
CREATE UNIQUE INDEX uq_journal_entries_storno_of
  ON journal_entries(storno_of) WHERE storno_of IS NOT NULL;

ALTER TABLE journal_entries
  ADD CONSTRAINT chk_storno_has_original CHECK (is_storno = (storno_of IS NOT NULL));

CREATE OR REPLACE FUNCTION storno_entry(
  p_entry_id   UUID,
  p_reason     TEXT,
  p_entry_date DATE DEFAULT NULL      -- NULL = same date as the original
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_orig      journal_entries%ROWTYPE;
  v_existing  UUID;
  v_date      DATE;
  v_period    accounting_periods%ROWTYPE;
  v_period_id UUID;
  v_storno_id UUID;
BEGIN
  IF p_reason IS NULL OR btrim(p_reason) = '' THEN
    RAISE EXCEPTION 'A storno needs a reason';
  END IF;

  SELECT * INTO v_orig FROM journal_entries WHERE id = p_entry_id;
  IF v_orig.id IS NULL THEN
    RAISE EXCEPTION 'Unknown journal entry: %', p_entry_id;
  END IF;
  IF v_orig.is_storno THEN
    RAISE EXCEPTION 'Entry % is itself a storno and cannot be reversed; post a new entry instead', p_entry_id;
  END IF;

  -- Idempotent: reversing the same entry twice returns the first storno.
  SELECT id INTO v_existing FROM journal_entries WHERE storno_of = p_entry_id;
  IF v_existing IS NOT NULL THEN
    RETURN jsonb_build_object('status', 'duplicate', 'entry_id', p_entry_id, 'storno_entry_id', v_existing);
  END IF;

  v_date := COALESCE(p_entry_date, v_orig.entry_date);

  SELECT * INTO v_period
  FROM accounting_periods
  WHERE entity_id = v_orig.entity_id
    AND year  = EXTRACT(YEAR  FROM v_date)::SMALLINT
    AND month = EXTRACT(MONTH FROM v_date)::SMALLINT;

  IF v_period.id IS NULL THEN
    -- Auto-create open period for demo (Phase 2: require pre-creation)
    INSERT INTO accounting_periods (entity_id, year, month, status)
    VALUES (v_orig.entity_id, EXTRACT(YEAR FROM v_date)::SMALLINT, EXTRACT(MONTH FROM v_date)::SMALLINT, 'open')
    RETURNING id INTO v_period_id;
  ELSIF v_period.status <> 'open' THEN
    RAISE EXCEPTION 'Period %-% is %; pass a storno date in an open period',
      v_period.year, lpad(v_period.month::text, 2, '0'), v_period.status;
  ELSE
    v_period_id := v_period.id;
  END IF;

  INSERT INTO journal_entries (
    source_event_id, entity_id, period_id, entry_date,
    description_ru, description_en,
    posting_rule_id, is_storno, storno_of, is_demo
  ) VALUES (
    v_orig.source_event_id, v_orig.entity_id, v_period_id, v_date,
    format('СТОРНО: %s (%s)', v_orig.description_ru, btrim(p_reason)),
    format('STORNO: %s (%s)', v_orig.description_en, btrim(p_reason)),
    v_orig.posting_rule_id, true, v_orig.id, v_orig.is_demo
  ) RETURNING id INTO v_storno_id;

  INSERT INTO journal_lines (
    entry_id, line_number, account_id, side,
    amount, currency, exchange_rate, amount_uzs,
    entity_id, product_id, counterparty_id, contract_ref, reserve_type, is_demo
  )
  SELECT
    v_storno_id, line_number, account_id,
    CASE side WHEN 'debit' THEN 'credit' ELSE 'debit' END,
    amount, currency, exchange_rate, amount_uzs,
    entity_id, product_id, counterparty_id, contract_ref, reserve_type, is_demo
  FROM journal_lines
  WHERE entry_id = v_orig.id;

  PERFORM validate_entry_balance(v_storno_id);

  RETURN jsonb_build_object('status', 'posted', 'entry_id', p_entry_id, 'storno_entry_id', v_storno_id);
END;
$$;

-- Like post_event: server-side only.
REVOKE EXECUTE ON FUNCTION storno_entry(UUID, TEXT, DATE) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION storno_entry(UUID, TEXT, DATE) TO service_role;

-- ----------------------------------------------------------------
-- TRIAL BALANCE (оборотно-сальдовая ведомость)
-- Opening balance, period turnover and closing balance per account.
-- Runs with the caller's rights, so RLS on the journal still applies.
-- ----------------------------------------------------------------

CREATE OR REPLACE FUNCTION trial_balance(
  p_entity_code TEXT,
  p_from        DATE,
  p_to          DATE,
  p_is_demo     BOOLEAN DEFAULT true
)
RETURNS TABLE (
  account_id      UUID,
  code            TEXT,
  name_ru         TEXT,
  name_en         TEXT,
  name_uz         TEXT,
  account_type    TEXT,
  opening_debit   NUMERIC,
  opening_credit  NUMERIC,
  turnover_debit  NUMERIC,
  turnover_credit NUMERIC,
  closing_debit   NUMERIC,
  closing_credit  NUMERIC
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH moves AS (
    SELECT
      jl.account_id,
      COALESCE(SUM(CASE WHEN jl.side = 'debit' THEN jl.amount_uzs ELSE -jl.amount_uzs END)
               FILTER (WHERE je.entry_date < p_from), 0)                                   AS opening_net,
      COALESCE(SUM(jl.amount_uzs) FILTER (WHERE je.entry_date >= p_from AND jl.side = 'debit'),  0) AS turnover_debit,
      COALESCE(SUM(jl.amount_uzs) FILTER (WHERE je.entry_date >= p_from AND jl.side = 'credit'), 0) AS turnover_credit
    FROM journal_lines jl
    JOIN journal_entries je ON je.id = jl.entry_id
    JOIN entities e         ON e.id = je.entity_id
    WHERE e.code = p_entity_code
      AND je.is_demo = p_is_demo
      AND je.entry_date <= p_to
    GROUP BY jl.account_id
  )
  SELECT
    a.id, a.code, a.name_ru, a.name_en, a.name_uz, a.account_type,
    GREATEST(m.opening_net, 0),
    GREATEST(-m.opening_net, 0),
    m.turnover_debit,
    m.turnover_credit,
    GREATEST(m.opening_net + m.turnover_debit - m.turnover_credit, 0),
    GREATEST(-(m.opening_net + m.turnover_debit - m.turnover_credit), 0)
  FROM moves m
  JOIN accounts a ON a.id = m.account_id
  ORDER BY a.code;
$$;

REVOKE EXECUTE ON FUNCTION trial_balance(TEXT, DATE, DATE, BOOLEAN) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION trial_balance(TEXT, DATE, DATE, BOOLEAN) TO authenticated, service_role;
