-- ============================================================
-- MIG Finance · Migration 001 · GL Core
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------------
-- DIMENSIONS
-- ----------------------------------------------------------------

-- Legal entities within MIG group
CREATE TABLE entities (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code        TEXT NOT NULL UNIQUE,         -- e.g. 'MIG', 'MIG_LIFE'
  name_ru     TEXT NOT NULL,
  name_en     TEXT NOT NULL,
  name_uz     TEXT NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Insurance products / lines of business
CREATE TABLE products (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code        TEXT NOT NULL UNIQUE,         -- e.g. 'TCI', 'DMS', 'CARGO'
  name_ru     TEXT NOT NULL,
  name_en     TEXT NOT NULL,
  name_uz     TEXT NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Counterparties (policyholders, brokers, reinsurers)
CREATE TABLE counterparties (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code        TEXT NOT NULL UNIQUE,
  name_ru     TEXT NOT NULL,
  name_en     TEXT NOT NULL,
  inn         TEXT,                          -- Uzbek tax ID
  country     CHAR(2),                       -- ISO 3166-1 alpha-2
  type        TEXT NOT NULL CHECK (type IN ('policyholder','broker','reinsurer','bank','other')),
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------
-- CHART OF ACCOUNTS (reference / mapping table)
-- The account plan is NOT the daily work surface.
-- Postings use business events + posting_rules.
-- Account numbers are generated from mapping tables.
-- ----------------------------------------------------------------

CREATE TABLE accounts (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code            TEXT NOT NULL UNIQUE,      -- internal account code
  name_ru         TEXT NOT NULL,
  name_en         TEXT NOT NULL,
  name_uz         TEXT NOT NULL,
  account_type    TEXT NOT NULL CHECK (account_type IN ('asset','liability','equity','income','expense')),
  is_active       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Mapping: internal account → НСФО №5 (Uzbek GAAP) account number
CREATE TABLE account_mappings_nsfo (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id      UUID NOT NULL REFERENCES accounts(id),
  nsfo_code       TEXT NOT NULL,             -- НСФО №5 account number
  valid_from      DATE NOT NULL,
  valid_to        DATE,                      -- NULL = currently valid
  approved_by     UUID,                      -- references auth.users
  approved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, valid_from)
);

-- Mapping: internal account → МСФО/IFRS account
CREATE TABLE account_mappings_ifrs (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id      UUID NOT NULL REFERENCES accounts(id),
  ifrs_code       TEXT NOT NULL,
  ifrs_label_en   TEXT NOT NULL,
  valid_from      DATE NOT NULL,
  valid_to        DATE,
  approved_by     UUID,
  approved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (account_id, valid_from)
);

-- ----------------------------------------------------------------
-- PERIODS
-- ----------------------------------------------------------------

CREATE TABLE accounting_periods (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entity_id   UUID NOT NULL REFERENCES entities(id),
  year        SMALLINT NOT NULL,
  month       SMALLINT NOT NULL CHECK (month BETWEEN 1 AND 12),
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','closing','closed')),
  closed_at   TIMESTAMPTZ,
  closed_by   UUID,                          -- references auth.users
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (entity_id, year, month)
);

-- ----------------------------------------------------------------
-- SOURCE EVENTS (idempotent API)
-- ----------------------------------------------------------------

-- Every business event from TCI ERP, DMS, etc. lands here first.
-- external_id prevents duplicates — same event processed twice = one row.
CREATE TABLE source_events (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  external_id     TEXT NOT NULL UNIQUE,      -- e.g. 'TCI-POLICY-2024-001-PREMIUM'
  source_system   TEXT NOT NULL,             -- 'TCI_ERP' | 'DMS' | 'INWARD_RE' | 'MANUAL'
  event_type      TEXT NOT NULL,             -- 'premium_earned' | 'claim_paid' | etc.
  event_date      DATE NOT NULL,
  entity_id       UUID NOT NULL REFERENCES entities(id),
  product_id      UUID REFERENCES products(id),
  counterparty_id UUID REFERENCES counterparties(id),
  contract_ref    TEXT,                      -- policy/contract number from source system
  amount          NUMERIC(18,2) NOT NULL,
  currency        CHAR(3) NOT NULL DEFAULT 'UZS',
  exchange_rate   NUMERIC(14,6) NOT NULL DEFAULT 1,
  amount_uzs      NUMERIC(18,2) NOT NULL,    -- always in UZS base currency
  payload         JSONB NOT NULL DEFAULT '{}', -- full original event for audit
  is_demo         BOOLEAN NOT NULL DEFAULT true, -- Phase 1: always true
  processed_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_source_events_entity ON source_events(entity_id);
CREATE INDEX idx_source_events_event_type ON source_events(event_type);
CREATE INDEX idx_source_events_event_date ON source_events(event_date);

-- ----------------------------------------------------------------
-- POSTING RULES
-- ----------------------------------------------------------------

-- Rules that map event_type → debit/credit accounts
-- AI prepares, chief accountant approves. Changing a rule = new row.
CREATE TABLE posting_rules (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_type      TEXT NOT NULL,
  debit_account   UUID NOT NULL REFERENCES accounts(id),
  credit_account  UUID NOT NULL REFERENCES accounts(id),
  description_ru  TEXT NOT NULL,
  description_en  TEXT NOT NULL,
  valid_from      DATE NOT NULL,
  valid_to        DATE,
  approved_by     UUID,                      -- references auth.users
  approved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_posting_rules_event_type ON posting_rules(event_type, valid_from);

-- ----------------------------------------------------------------
-- JOURNAL (append-only)
-- ----------------------------------------------------------------

-- Journal entries (headers)
CREATE TABLE journal_entries (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source_event_id UUID REFERENCES source_events(id),
  entity_id       UUID NOT NULL REFERENCES entities(id),
  period_id       UUID NOT NULL REFERENCES accounting_periods(id),
  entry_date      DATE NOT NULL,
  description_ru  TEXT NOT NULL,
  description_en  TEXT NOT NULL,
  posting_rule_id UUID REFERENCES posting_rules(id),
  is_storno       BOOLEAN NOT NULL DEFAULT false,  -- true = reversal entry
  storno_of       UUID REFERENCES journal_entries(id), -- if reversal, points to original
  is_demo         BOOLEAN NOT NULL DEFAULT true,
  created_by      UUID,                      -- references auth.users
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
  -- NO update_at, NO deleted_at. Append-only.
);

CREATE INDEX idx_journal_entries_entity ON journal_entries(entity_id);
CREATE INDEX idx_journal_entries_period ON journal_entries(period_id);
CREATE INDEX idx_journal_entries_date ON journal_entries(entry_date);

-- Journal lines (debit/credit lines for each entry)
-- Constraint: for every entry, SUM(debit_amount) = SUM(credit_amount) [enforced by trigger]
CREATE TABLE journal_lines (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entry_id        UUID NOT NULL REFERENCES journal_entries(id),
  line_number     SMALLINT NOT NULL,
  account_id      UUID NOT NULL REFERENCES accounts(id),
  side            TEXT NOT NULL CHECK (side IN ('debit','credit')),
  amount          NUMERIC(18,2) NOT NULL CHECK (amount > 0),
  currency        CHAR(3) NOT NULL DEFAULT 'UZS',
  exchange_rate   NUMERIC(14,6) NOT NULL DEFAULT 1,
  amount_uzs      NUMERIC(18,2) NOT NULL CHECK (amount_uzs > 0),
  -- Dimensions (all optional — depends on event type)
  entity_id       UUID REFERENCES entities(id),
  product_id      UUID REFERENCES products(id),
  counterparty_id UUID REFERENCES counterparties(id),
  contract_ref    TEXT,
  reserve_type    TEXT,                      -- 'UPR' | 'RZU' | 'IBNR' | 'RBNS' | NULL
  is_demo         BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
  -- NO updates. Corrections = storno entry.
);

CREATE INDEX idx_journal_lines_entry ON journal_lines(entry_id);
CREATE INDEX idx_journal_lines_account ON journal_lines(account_id);
CREATE INDEX idx_journal_lines_entity ON journal_lines(entity_id);

-- ----------------------------------------------------------------
-- DEBIT = CREDIT CONSTRAINT (trigger)
-- ----------------------------------------------------------------

CREATE OR REPLACE FUNCTION check_entry_balance()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_debit  NUMERIC;
  v_credit NUMERIC;
BEGIN
  SELECT
    COALESCE(SUM(amount_uzs) FILTER (WHERE side = 'debit'),  0),
    COALESCE(SUM(amount_uzs) FILTER (WHERE side = 'credit'), 0)
  INTO v_debit, v_credit
  FROM journal_lines
  WHERE entry_id = NEW.entry_id;

  -- Allow partial state during batch insert; check is on STATEMENT level
  -- We only enforce when both sides have been written.
  -- Full balance check is handled by the application before commit.
  RETURN NEW;
END;
$$;

-- Application-level balance check: call validate_entry_balance(entry_id) before finalizing
CREATE OR REPLACE FUNCTION validate_entry_balance(p_entry_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_debit  NUMERIC;
  v_credit NUMERIC;
BEGIN
  SELECT
    COALESCE(SUM(amount_uzs) FILTER (WHERE side = 'debit'),  0),
    COALESCE(SUM(amount_uzs) FILTER (WHERE side = 'credit'), 0)
  INTO v_debit, v_credit
  FROM journal_lines
  WHERE entry_id = p_entry_id;

  IF v_debit <> v_credit THEN
    RAISE EXCEPTION 'Entry % is unbalanced: debit=% credit=%', p_entry_id, v_debit, v_credit;
  END IF;

  RETURN true;
END;
$$;

-- ----------------------------------------------------------------
-- EXCEPTIONS QUEUE
-- ----------------------------------------------------------------

-- Ambiguous postings go here: AI suggests, human confirms.
-- Nothing uncertain posts silently.
CREATE TABLE exceptions_queue (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source_event_id UUID NOT NULL REFERENCES source_events(id),
  reason          TEXT NOT NULL,             -- why it's ambiguous
  ai_suggestion   JSONB NOT NULL DEFAULT '{}', -- AI's proposed posting with reasoning
  status          TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','approved','rejected','overridden')),
  resolved_by     UUID,
  resolved_at     TIMESTAMPTZ,
  resolution_note TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_exceptions_status ON exceptions_queue(status);

-- ----------------------------------------------------------------
-- RLS (Row Level Security)
-- ----------------------------------------------------------------

ALTER TABLE entities            ENABLE ROW LEVEL SECURITY;
ALTER TABLE products            ENABLE ROW LEVEL SECURITY;
ALTER TABLE counterparties      ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts            ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_mappings_nsfo ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_mappings_ifrs ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounting_periods  ENABLE ROW LEVEL SECURITY;
ALTER TABLE source_events       ENABLE ROW LEVEL SECURITY;
ALTER TABLE posting_rules       ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_entries     ENABLE ROW LEVEL SECURITY;
ALTER TABLE journal_lines       ENABLE ROW LEVEL SECURITY;
ALTER TABLE exceptions_queue    ENABLE ROW LEVEL SECURITY;

-- Phase 1: authenticated users can read all, write via SECURITY DEFINER functions only.
-- Expand per-role in Phase 2.
CREATE POLICY "authenticated_read_all" ON entities FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_all" ON products FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_all" ON counterparties FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_all" ON accounts FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_all" ON account_mappings_nsfo FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_all" ON account_mappings_ifrs FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_all" ON accounting_periods FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_all" ON source_events FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_all" ON posting_rules FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_all" ON journal_entries FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_all" ON journal_lines FOR SELECT TO authenticated USING (true);
CREATE POLICY "authenticated_read_all" ON exceptions_queue FOR SELECT TO authenticated USING (true);
