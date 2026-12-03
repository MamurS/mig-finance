import { cleanSearch, PAGE_SIZE, sumAmounts } from './format'
import { supabase } from './supabase'

export interface NamedAccount {
  code: string
  name_ru: string
  name_en: string
  name_uz: string
}

export interface JournalLine {
  line_number: number
  side: 'debit' | 'credit'
  amount_uzs: number
  accounts: NamedAccount
}

export interface JournalEntry {
  id: string
  entry_date: string
  description_ru: string
  description_en: string
  is_storno: boolean
  storno_of: string | null
  is_demo: boolean
  journal_lines: JournalLine[]
}

export type StornoFilter = 'all' | 'only' | 'exclude'

/** One page of journal entries with their lines. Phase 1: demo entries only. */
export async function fetchJournalPage(
  page: number,
  opts: { search?: string; storno?: StornoFilter } = {},
): Promise<{ rows: JournalEntry[]; total: number }> {
  const from = page * PAGE_SIZE
  let q = supabase
    .from('journal_entries')
    .select(
      `id, entry_date, description_ru, description_en, is_storno, storno_of, is_demo,
       journal_lines ( line_number, side, amount_uzs, accounts ( code, name_ru, name_en, name_uz ) )`,
      { count: 'exact' },
    )
    .eq('is_demo', true)

  const term = cleanSearch(opts.search ?? '')
  if (term) q = q.or(`description_ru.ilike.*${term}*,description_en.ilike.*${term}*`)
  if (opts.storno === 'only') q = q.eq('is_storno', true)
  if (opts.storno === 'exclude') q = q.eq('is_storno', false)

  const { data, error, count } = await q
    .order('entry_date', { ascending: true })
    // Posting order within a day, so a storno always follows the entry it reverses.
    .order('created_at', { ascending: true })
    // An entry and its storno posted in one transaction share a timestamp: original first.
    .order('is_storno', { ascending: true })
    .order('id', { ascending: true })
    .range(from, from + PAGE_SIZE - 1)

  if (error) throw error
  return { rows: (data ?? []) as unknown as JournalEntry[], total: count ?? 0 }
}

/** Sum of one side of an entry, in UZS. */
export function sideTotal(lines: Pick<JournalLine, 'side' | 'amount_uzs'>[], side: JournalLine['side']): number {
  return sumAmounts(lines.filter((l) => l.side === side).map((l) => l.amount_uzs))
}

export interface EntryDetailLine {
  id: string
  line_number: number
  side: 'debit' | 'credit'
  amount: number
  currency: string
  exchange_rate: number
  amount_uzs: number
  contract_ref: string | null
  accounts: NamedAccount
  products: { code: string } | null
  counterparties: { name_ru: string; name_en: string } | null
}

export interface EntryDetail {
  id: string
  entry_date: string
  description_ru: string
  description_en: string
  is_storno: boolean
  storno_of: string | null
  is_demo: boolean
  created_at: string
  entities: { code: string; name_ru: string; name_en: string; name_uz: string }
  accounting_periods: { year: number; month: number; status: string }
  source_events: { id: string; external_id: string; source_system: string; event_type: string } | null
  posting_rules: { event_type: string; description_ru: string; description_en: string } | null
  journal_lines: EntryDetailLine[]
  /** Id of the storno that reverses this entry, if any. */
  reversed_by: string | null
}

export async function fetchEntry(id: string): Promise<EntryDetail> {
  const [entry, reversal] = await Promise.all([
    supabase
      .from('journal_entries')
      .select(
        `id, entry_date, description_ru, description_en, is_storno, storno_of, is_demo, created_at,
         entities ( code, name_ru, name_en, name_uz ),
         accounting_periods ( year, month, status ),
         source_events ( id, external_id, source_system, event_type ),
         posting_rules ( event_type, description_ru, description_en ),
         journal_lines ( id, line_number, side, amount, currency, exchange_rate, amount_uzs, contract_ref,
           accounts ( code, name_ru, name_en, name_uz ), products ( code ), counterparties ( name_ru, name_en ) )`,
      )
      .eq('id', id)
      .single(),
    supabase.from('journal_entries').select('id').eq('storno_of', id).maybeSingle(),
  ])
  if (entry.error) throw entry.error
  if (reversal.error) throw reversal.error
  const detail = entry.data as unknown as EntryDetail
  detail.journal_lines.sort((a, b) => a.line_number - b.line_number)
  return { ...detail, reversed_by: reversal.data?.id ?? null }
}

export interface JournalItem {
  id: string
  side: 'debit' | 'credit'
  amount_uzs: number
  contract_ref: string | null
  accounts: NamedAccount & { account_type: string }
  products: { code: string } | null
  counterparties: { name_ru: string; name_en: string } | null
  journal_entries: { id: string; entry_date: string; description_ru: string; description_en: string; is_storno: boolean }
}

/** One page of journal lines ("journal items"), oldest first. Phase 1: demo lines only. */
export async function fetchItemsPage(
  page: number,
  opts: { search?: string; side?: 'debit' | 'credit' | null } = {},
): Promise<{ rows: JournalItem[]; total: number }> {
  const from = page * PAGE_SIZE
  let q = supabase
    .from('journal_lines')
    .select(
      `id, side, amount_uzs, contract_ref,
       accounts ( code, name_ru, name_en, name_uz, account_type ),
       products ( code ), counterparties ( name_ru, name_en ),
       journal_entries!inner ( id, entry_date, description_ru, description_en, is_storno )`,
      { count: 'exact' },
    )
    .eq('is_demo', true)

  const term = cleanSearch(opts.search ?? '')
  if (term) q = q.ilike('contract_ref', `*${term}*`)
  if (opts.side) q = q.eq('side', opts.side)

  const { data, error, count } = await q
    .order('journal_entries(entry_date)', { ascending: true })
    .order('created_at', { ascending: true })
    .order('line_number', { ascending: true })
    .range(from, from + PAGE_SIZE - 1)

  if (error) throw error
  return { rows: (data ?? []) as unknown as JournalItem[], total: count ?? 0 }
}
