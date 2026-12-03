import type { AccountType } from './accounts'
import { supabase } from './supabase'

export interface TrialBalanceRow {
  account_id: string
  code: string
  name_ru: string
  name_en: string
  name_uz: string
  account_type: AccountType
  opening_debit: number
  opening_credit: number
  turnover_debit: number
  turnover_credit: number
  closing_debit: number
  closing_credit: number
}

export const TB_COLUMNS = [
  'opening_debit',
  'opening_credit',
  'turnover_debit',
  'turnover_credit',
  'closing_debit',
  'closing_credit',
] as const
export type TbColumn = (typeof TB_COLUMNS)[number]

export interface Entity {
  code: string
  name_ru: string
  name_en: string
  name_uz: string
}

export async function fetchEntities(): Promise<Entity[]> {
  const { data, error } = await supabase
    .from('entities')
    .select('code, name_ru, name_en, name_uz')
    .eq('is_active', true)
    .order('code')
  if (error) throw error
  return (data ?? []) as Entity[]
}

/** First and last entry dates in the journal, used to pick a default period that actually has data. */
export async function fetchJournalDateRange(): Promise<{ first: string; last: string } | null> {
  const edge = async (ascending: boolean) => {
    const { data, error } = await supabase
      .from('journal_entries')
      .select('entry_date')
      .eq('is_demo', true)
      .order('entry_date', { ascending })
      .limit(1)
    if (error) throw error
    return (data?.[0]?.entry_date as string | undefined) ?? null
  }
  const [first, last] = await Promise.all([edge(true), edge(false)])
  return first && last ? { first, last } : null
}

/** Whole calendar years covering the journal; the current year when the journal is empty. */
export function defaultPeriod(range: { first: string; last: string } | null, today = new Date()) {
  const fromYear = range ? range.first.slice(0, 4) : String(today.getFullYear())
  const toYear = range ? range.last.slice(0, 4) : String(today.getFullYear())
  return { from: `${fromYear}-01-01`, to: `${toYear}-12-31` }
}

/** Phase 1: demo entries only. */
export async function fetchTrialBalance(entityCode: string, from: string, to: string): Promise<TrialBalanceRow[]> {
  const { data, error } = await supabase.rpc('trial_balance', {
    p_entity_code: entityCode,
    p_from: from,
    p_to: to,
    p_is_demo: true,
  })
  if (error) throw error
  return ((data ?? []) as TrialBalanceRow[]).map((r) => {
    const row = { ...r }
    for (const c of TB_COLUMNS) row[c] = Number(r[c])
    return row
  })
}

/** Column totals, summed in tiyin (1/100 UZS) so floating point cannot drift. */
export function totals(rows: TrialBalanceRow[]): Record<TbColumn, number> {
  const out = {} as Record<TbColumn, number>
  for (const c of TB_COLUMNS) out[c] = rows.reduce((sum, r) => sum + Math.round(r[c] * 100), 0) / 100
  return out
}

/** A trial balance is sound when debits equal credits in the opening, turnover and closing columns. */
export function isBalanced(t: Record<TbColumn, number>): boolean {
  return (
    t.opening_debit === t.opening_credit && t.turnover_debit === t.turnover_credit && t.closing_debit === t.closing_credit
  )
}
