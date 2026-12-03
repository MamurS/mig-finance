/* eslint-disable @typescript-eslint/no-explicit-any */
import { supabase } from './supabase'
import { fetchEntities, fetchTrialBalance, isBalanced, totals, type Entity } from './trialBalance'

export interface DashboardData {
  entries: number
  stornos: number
  events: number
  exceptionsPending: number
  ledgers: { entity: Entity; turnover: number; balanced: boolean; accounts: number }[]
  recent: { id: string; entry_date: string; description_ru: string; description_en: string; is_storno: boolean }[]
}

async function count(table: string, filter?: (q: any) => any): Promise<number> {
  let q = supabase.from(table).select('id', { count: 'exact', head: true })
  if (filter) q = filter(q)
  const { count, error } = await q
  if (error) throw error
  return count ?? 0
}

/** Everything the dashboard shows. Phase 1: demo data only. */
export async function fetchDashboard(): Promise<DashboardData> {
  const [entries, stornos, events, exceptionsPending, entities, recent] = await Promise.all([
    count('journal_entries', (q) => q.eq('is_demo', true)),
    count('journal_entries', (q) => q.eq('is_demo', true).eq('is_storno', true)),
    count('source_events', (q) => q.eq('is_demo', true)),
    count('exceptions_queue', (q) => q.eq('status', 'pending')),
    fetchEntities(),
    supabase
      .from('journal_entries')
      .select('id, entry_date, description_ru, description_en, is_storno')
      .eq('is_demo', true)
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('is_storno', { ascending: false })
      .limit(5),
  ])
  if (recent.error) throw recent.error

  // All-time ledger per legal entity, like a card per journal.
  const ledgers = await Promise.all(
    entities.map(async (entity) => {
      const rows = await fetchTrialBalance(entity.code, '1900-01-01', '2999-12-31')
      const t = totals(rows)
      return { entity, turnover: t.turnover_debit, balanced: isBalanced(t), accounts: rows.length }
    }),
  )

  return { entries, stornos, events, exceptionsPending, ledgers, recent: recent.data ?? [] }
}
