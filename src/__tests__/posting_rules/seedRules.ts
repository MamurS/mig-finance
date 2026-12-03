import { readFileSync } from 'node:fs'

export interface SeedRule {
  event_type: string
  debit_code: string
  credit_code: string
}

/**
 * Reads the posting rules straight out of supabase/seed.sql, so the contract
 * tests fail if someone changes what the database is actually seeded with.
 */
export function loadSeedRules(): Map<string, SeedRule> {
  const sql = readFileSync(new URL('../../../supabase/seed.sql', import.meta.url), 'utf8')
  const block = sql.slice(sql.indexOf('INSERT INTO posting_rules'), sql.indexOf('AS r(event_type'))
  const rules = new Map<string, SeedRule>()
  for (const m of block.matchAll(/\(\s*'([a-z_]+)',\s*'(\d+)',\s*'(\d+)'/g)) {
    rules.set(m[1], { event_type: m[1], debit_code: m[2], credit_code: m[3] })
  }
  return rules
}

/** Mirrors post_event(): one debit and one credit line of amount × rate. */
export function buildLines(rule: SeedRule, amount: number, exchangeRate = 1) {
  const amount_uzs = Math.round(amount * exchangeRate * 100) / 100
  return [
    { side: 'debit' as const, account: rule.debit_code, amount_uzs },
    { side: 'credit' as const, account: rule.credit_code, amount_uzs },
  ]
}
