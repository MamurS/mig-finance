-- ============================================================
-- post_event: idempotent event ingestion
-- Called by API; never called from frontend directly.
-- ============================================================

CREATE OR REPLACE FUNCTION post_event(
  p_external_id     TEXT,
  p_source_system   TEXT,
  p_event_type      TEXT,
  p_event_date      DATE,
  p_entity_code     TEXT,
  p_product_code    TEXT,
  p_counterparty_code TEXT,
  p_contract_ref    TEXT,
  p_amount          NUMERIC,
  p_currency        CHAR(3),
  p_exchange_rate   NUMERIC,
  p_payload         JSONB,
  p_is_demo         BOOLEAN DEFAULT true
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_entity_id       UUID;
  v_product_id      UUID;
  v_counterparty_id UUID;
  v_event_id        UUID;
  v_amount_uzs      NUMERIC;
  v_period_id       UUID;
  v_rule            posting_rules%ROWTYPE;
  v_entry_id        UUID;
  v_year            SMALLINT;
  v_month           SMALLINT;
BEGIN
  -- Idempotency check
  IF EXISTS (SELECT 1 FROM source_events WHERE external_id = p_external_id) THEN
    RETURN jsonb_build_object('status', 'duplicate', 'external_id', p_external_id);
  END IF;

  -- Resolve dimensions
  SELECT id INTO v_entity_id FROM entities WHERE code = p_entity_code AND is_active = true;
  IF v_entity_id IS NULL THEN
    RAISE EXCEPTION 'Unknown entity code: %', p_entity_code;
  END IF;

  IF p_product_code IS NOT NULL THEN
    SELECT id INTO v_product_id FROM products WHERE code = p_product_code AND is_active = true;
  END IF;

  IF p_counterparty_code IS NOT NULL THEN
    SELECT id INTO v_counterparty_id FROM counterparties WHERE code = p_counterparty_code AND is_active = true;
  END IF;

  -- Calculate UZS amount
  v_amount_uzs := p_amount * p_exchange_rate;

  -- Insert source event
  INSERT INTO source_events (
    external_id, source_system, event_type, event_date,
    entity_id, product_id, counterparty_id, contract_ref,
    amount, currency, exchange_rate, amount_uzs,
    payload, is_demo, processed_at
  ) VALUES (
    p_external_id, p_source_system, p_event_type, p_event_date,
    v_entity_id, v_product_id, v_counterparty_id, p_contract_ref,
    p_amount, p_currency, p_exchange_rate, v_amount_uzs,
    p_payload, p_is_demo, NOW()
  ) RETURNING id INTO v_event_id;

  -- Resolve accounting period
  v_year  := EXTRACT(YEAR  FROM p_event_date)::SMALLINT;
  v_month := EXTRACT(MONTH FROM p_event_date)::SMALLINT;

  SELECT id INTO v_period_id
  FROM accounting_periods
  WHERE entity_id = v_entity_id AND year = v_year AND month = v_month AND status = 'open';

  IF v_period_id IS NULL THEN
    -- Auto-create open period for demo (Phase 2: require pre-creation)
    INSERT INTO accounting_periods (entity_id, year, month, status)
    VALUES (v_entity_id, v_year, v_month, 'open')
    RETURNING id INTO v_period_id;
  END IF;

  -- Look up posting rule
  SELECT * INTO v_rule
  FROM posting_rules
  WHERE event_type = p_event_type
    AND valid_from <= p_event_date
    AND (valid_to IS NULL OR valid_to >= p_event_date)
  ORDER BY valid_from DESC
  LIMIT 1;

  IF v_rule.id IS NULL THEN
    -- No rule → exceptions queue
    INSERT INTO exceptions_queue (source_event_id, reason, ai_suggestion)
    VALUES (
      v_event_id,
      format('No posting rule found for event_type: %s', p_event_type),
      '{}'::jsonb
    );
    RETURN jsonb_build_object('status', 'exception', 'event_id', v_event_id);
  END IF;

  -- Create journal entry
  INSERT INTO journal_entries (
    source_event_id, entity_id, period_id, entry_date,
    description_ru, description_en,
    posting_rule_id, is_demo
  ) VALUES (
    v_event_id, v_entity_id, v_period_id, p_event_date,
    format('%s — %s', p_event_type, p_contract_ref),
    format('%s — %s', p_event_type, p_contract_ref),
    v_rule.id, p_is_demo
  ) RETURNING id INTO v_entry_id;

  -- Create debit line
  INSERT INTO journal_lines (
    entry_id, line_number, account_id, side,
    amount, currency, exchange_rate, amount_uzs,
    entity_id, product_id, counterparty_id, contract_ref, is_demo
  ) VALUES (
    v_entry_id, 1, v_rule.debit_account, 'debit',
    p_amount, p_currency, p_exchange_rate, v_amount_uzs,
    v_entity_id, v_product_id, v_counterparty_id, p_contract_ref, p_is_demo
  );

  -- Create credit line
  INSERT INTO journal_lines (
    entry_id, line_number, account_id, side,
    amount, currency, exchange_rate, amount_uzs,
    entity_id, product_id, counterparty_id, contract_ref, is_demo
  ) VALUES (
    v_entry_id, 2, v_rule.credit_account, 'credit',
    p_amount, p_currency, p_exchange_rate, v_amount_uzs,
    v_entity_id, v_product_id, v_counterparty_id, p_contract_ref, p_is_demo
  );

  -- Validate balance (will raise if unbalanced)
  PERFORM validate_entry_balance(v_entry_id);

  RETURN jsonb_build_object(
    'status',   'posted',
    'event_id', v_event_id,
    'entry_id', v_entry_id
  );
END;
$$;
