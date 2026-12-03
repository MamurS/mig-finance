-- ============================================================
-- MIG Finance · Demo Seed Data
-- All is_demo = true. Safe to wipe and re-seed at any time.
-- ============================================================

-- Entities
INSERT INTO entities (code, name_ru, name_en, name_uz) VALUES
  ('MIG',      'Мозаик Иншуранс Груп АО',   'Mosaic Insurance Group JSC', 'Mosaic Sugʻurta Guruhi AJ'),
  ('MIG_LIFE', 'Мозаик Лайф АО',             'Mosaic Life JSC',            'Mosaic Life AJ');

-- Products
INSERT INTO products (code, name_ru, name_en, name_uz) VALUES
  ('TCI',   'Страхование торговых кредитов', 'Trade Credit Insurance',  'Savdo kreditlarini sugʻurtalash'),
  ('DMS',   'Добровольное мед. страхование', 'Voluntary Health Ins.',   'Ixtiyoriy tibbiy sugʻurta'),
  ('CARGO', 'Грузовое страхование',          'Cargo Insurance',         'Yuk sugʻurtasi'),
  ('PROP',  'Имущественное страхование',     'Property Insurance',      'Mol-mulk sugʻurtasi');

-- Counterparties
INSERT INTO counterparties (code, name_ru, name_en, inn, country, type) VALUES
  ('DEMO_POLICYHOLDER_01', 'Демо Страхователь ООО', 'Demo Policyholder LLC', '123456789', 'UZ', 'policyholder'),
  ('DEMO_BROKER_01',       'Демо Брокер',           'Demo Broker',           '987654321', 'UZ', 'broker'),
  ('DEMO_REINSURER_01',    'Demo Reinsurer Ltd',    'Demo Reinsurer Ltd',    NULL,        'GB', 'reinsurer');

-- Accounts (internal coding)
INSERT INTO accounts (code, name_ru, name_en, name_uz, account_type) VALUES
  ('1010', 'Касса',                        'Cash',                      'Kassa',                    'asset'),
  ('1210', 'Дебиторская задолженность',    'Accounts Receivable',       'Debitorlik qarzi',         'asset'),
  ('5010', 'Страховые премии',             'Insurance Premiums',        'Sugʻurta mukofotlari',     'income'),
  ('6010', 'Страховые выплаты',            'Insurance Claims Paid',     'Sugʻurta toʻlovlari',      'expense'),
  ('2110', 'Страховые резервы — УПР',      'Insurance Reserves — UPR',  'Sugʻurta zahiralari—UPR',  'liability'),
  ('2120', 'Страховые резервы — РЗНУ',     'Insurance Reserves — RZU',  'Sugʻurta zahiralari—RZU',  'liability'),
  ('1910', 'НДС к возмещению',             'VAT Recoverable',           'QQS qaytarish',            'asset'),
  ('6310', 'НДС к уплате',                 'VAT Payable',               'QQS toʻlash',              'liability');

-- НСФО №5 mapping (Uzbek GAAP account codes — demo approximation)
INSERT INTO account_mappings_nsfo (account_id, nsfo_code, valid_from)
SELECT a.id, m.nsfo_code, '2024-01-01'
FROM accounts a
JOIN (VALUES
  ('1010', '10100'),
  ('1210', '12100'),
  ('5010', '50100'),
  ('6010', '60100'),
  ('2110', '21100'),
  ('2120', '21200'),
  ('1910', '19100'),
  ('6310', '63100')
) AS m(code, nsfo_code) ON a.code = m.code;

-- IFRS mapping (demo)
INSERT INTO account_mappings_ifrs (account_id, ifrs_code, ifrs_label_en, valid_from)
SELECT a.id, m.ifrs_code, m.label, '2024-01-01'
FROM accounts a
JOIN (VALUES
  ('1010', 'IAS7.Cash',       'Cash and Cash Equivalents'),
  ('1210', 'IFRS17.PAA.Pre',  'Premium Receivable'),
  ('5010', 'IFRS17.PAA.Rev',  'Premium Revenue'),
  ('6010', 'IFRS17.Claim',    'Claims Incurred'),
  ('2110', 'IFRS17.LRC',      'Liability for Remaining Coverage'),
  ('2120', 'IFRS17.LIC',      'Liability for Incurred Claims'),
  ('1910', 'IAS12.DTA',       'Deferred Tax Asset'),
  ('6310', 'IAS12.TL',        'Tax Liability')
) AS m(code, ifrs_code, label) ON a.code = m.code;

-- Posting rules
INSERT INTO posting_rules (event_type, debit_account, credit_account, description_ru, description_en, valid_from)
SELECT
  r.event_type,
  d.id AS debit_account,
  c.id AS credit_account,
  r.desc_ru,
  r.desc_en,
  '2024-01-01'::DATE
FROM (VALUES
  ('premium_earned',  '1210', '5010', 'Начисление страховой премии',  'Premium earned — receivable'),
  ('premium_paid',    '1010', '1210', 'Оплата страховой премии',      'Premium received — cash'),
  ('claim_paid',      '6010', '1010', 'Выплата страхового возмещения','Claim paid — cash'),
  ('reserve_upro',    '5010', '2110', 'Формирование резерва УПР',     'UPR reserve creation'),
  ('reserve_rznu',    '6010', '2120', 'Формирование резерва РЗНУ',    'RZU reserve creation')
) AS r(event_type, debit_code, credit_code, desc_ru, desc_en)
JOIN accounts d ON d.code = r.debit_code
JOIN accounts c ON c.code = r.credit_code;

-- Demo journal entries — 5 sample transactions
-- Use post_event() so the full pipeline runs

SELECT post_event(
  'TCI-POLICY-2024-001-PREMIUM', 'MANUAL', 'premium_earned',
  '2024-03-15', 'MIG', 'TCI', 'DEMO_POLICYHOLDER_01',
  'TCI-2024-001', 50000000, 'UZS', 1, '{"note":"Demo TCI premium"}', true
);

SELECT post_event(
  'TCI-POLICY-2024-001-PAID', 'MANUAL', 'premium_paid',
  '2024-03-20', 'MIG', 'TCI', 'DEMO_POLICYHOLDER_01',
  'TCI-2024-001', 50000000, 'UZS', 1, '{"note":"Demo TCI payment received"}', true
);

SELECT post_event(
  'DMS-POLICY-2024-001-PREMIUM', 'MANUAL', 'premium_earned',
  '2024-04-01', 'MIG', 'DMS', 'DEMO_POLICYHOLDER_01',
  'DMS-2024-001', 12000000, 'UZS', 1, '{"note":"Demo DMS premium"}', true
);

SELECT post_event(
  'TCI-CLAIM-2024-001-PAID', 'MANUAL', 'claim_paid',
  '2024-05-10', 'MIG', 'TCI', 'DEMO_POLICYHOLDER_01',
  'TCI-2024-001', 20000000, 'UZS', 1, '{"note":"Demo TCI claim payout"}', true
);

SELECT post_event(
  'DMS-CLAIM-2024-001-PAID', 'MANUAL', 'claim_paid',
  '2024-06-01', 'MIG', 'DMS', 'DEMO_BROKER_01',
  'DMS-2024-001', 3500000, 'UZS', 1, '{"note":"Demo DMS claim payout"}', true
);

-- A premium keyed twice by mistake, then corrected by storno (never by delete).
SELECT post_event(
  'DMS-POLICY-2024-001-PREMIUM-DUP', 'MANUAL', 'premium_earned',
  '2024-04-02', 'MIG', 'DMS', 'DEMO_POLICYHOLDER_01',
  'DMS-2024-001', 12000000, 'UZS', 1, '{"note":"Demo: premium keyed twice in error"}', true
);

SELECT storno_entry(
  (SELECT je.id FROM journal_entries je
     JOIN source_events se ON se.id = je.source_event_id
    WHERE se.external_id = 'DMS-POLICY-2024-001-PREMIUM-DUP' AND NOT je.is_storno),
  'Demo: duplicate of DMS-POLICY-2024-001-PREMIUM'
);
