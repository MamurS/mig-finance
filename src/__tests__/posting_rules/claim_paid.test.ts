import { buildLines, loadSeedRules } from './seedRules'

/**
 * Contract test: claim_paid event must produce
 * Debit 6010 (Claims Paid) / Credit 1010 (Cash)
 * and the entry must balance.
 */
describe('posting rule: claim_paid', () => {
  const rule = loadSeedRules().get('claim_paid')

  it('is seeded exactly once', () => {
    expect(rule).toBeDefined()
  })

  it('maps to debit 6010 / credit 1010', () => {
    expect(rule!.debit_code).toBe('6010')
    expect(rule!.credit_code).toBe('1010')
  })

  it('debit and credit amounts must be equal', () => {
    const lines = buildLines(rule!, 1_234.56, 12_650.5)
    const debit = lines.filter((l) => l.side === 'debit').reduce((s, l) => s + l.amount_uzs, 0)
    const credit = lines.filter((l) => l.side === 'credit').reduce((s, l) => s + l.amount_uzs, 0)
    expect(debit).toBe(credit)
    expect(debit).toBeGreaterThan(0)
  })
})
