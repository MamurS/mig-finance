import { defaultPeriod, isBalanced, totals, type TrialBalanceRow } from '../lib/trialBalance'

vi.mock('../lib/supabase', () => ({ supabase: {} }))

const row = (code: string, v: Partial<TrialBalanceRow>): TrialBalanceRow => ({
  account_id: code,
  code,
  name_ru: code,
  name_en: code,
  name_uz: code,
  account_type: 'asset',
  opening_debit: 0,
  opening_credit: 0,
  turnover_debit: 0,
  turnover_credit: 0,
  closing_debit: 0,
  closing_credit: 0,
  ...v,
})

describe('trial balance totals', () => {
  it('sums each column without floating point drift', () => {
    const t = totals([row('a', { turnover_debit: 0.1 }), row('b', { turnover_debit: 0.2 }), row('c', { turnover_credit: 0.3 })])
    expect(t.turnover_debit).toBe(0.3)
    expect(isBalanced(t)).toBe(true)
  })

  it('flags a ledger where debits and credits differ', () => {
    const t = totals([row('a', { closing_debit: 100 }), row('b', { closing_credit: 99.99 })])
    expect(isBalanced(t)).toBe(false)
  })
})

describe('defaultPeriod', () => {
  it('covers the whole calendar years that have entries', () => {
    expect(defaultPeriod({ first: '2024-03-15', last: '2025-02-01' })).toEqual({ from: '2024-01-01', to: '2025-12-31' })
  })
  it('falls back to the current year when the journal is empty', () => {
    expect(defaultPeriod(null, new Date(2026, 5, 1))).toEqual({ from: '2026-01-01', to: '2026-12-31' })
  })
})
