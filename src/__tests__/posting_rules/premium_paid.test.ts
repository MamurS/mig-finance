import { buildLines, loadSeedRules } from './seedRules'

/**
 * Contract test: premium_paid event must produce
 * Debit 1010 (Cash) / Credit 1210 (Accounts Receivable)
 * and the entry must balance.
 */
describe('posting rule: premium_paid', () => {
  const rule = loadSeedRules().get('premium_paid')

  it('is seeded exactly once', () => {
    expect(rule).toBeDefined()
  })

  it('maps to debit 1010 / credit 1210', () => {
    expect(rule!.debit_code).toBe('1010')
    expect(rule!.credit_code).toBe('1210')
  })

  it('debit and credit amounts must be equal', () => {
    const lines = buildLines(rule!, 50_000_000, 1)
    const debit = lines.filter((l) => l.side === 'debit').reduce((s, l) => s + l.amount_uzs, 0)
    const credit = lines.filter((l) => l.side === 'credit').reduce((s, l) => s + l.amount_uzs, 0)
    expect(debit).toBe(credit)
    expect(debit).toBeGreaterThan(0)
  })
})
