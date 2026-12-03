import { PAGE_SIZE } from './format'
import { supabase } from './supabase'

export interface JournalAccount {
  code: string
  name_ru: string
  name_en: string
  name_uz: string
}

export interface JournalLine {
  line_number: number
  side: 'debit' | 'credit'
  amount_uzs: number
  accounts: JournalAccount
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

/** One page of journal entries with their lines. Phase 1: demo entries only. */
export async function fetchJournalPage(page: number): Promise<{ rows: JournalEntry[]; total: number }> {
  const from = page * PAGE_SIZE
  const { data, error, count } = await supabase
    .from('journal_entries')
    .select(
      `id, entry_date, description_ru, description_en, is_storno, storno_of, is_demo,
       journal_lines ( line_number, side, amount_uzs, accounts ( code, name_ru, name_en, name_uz ) )`,
      { count: 'exact' },
    )
    .eq('is_demo', true)
    .order('entry_date', { ascending: true })
    // Posting order within a day, so a storno always follows the entry it reverses.
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
    .range(from, from + PAGE_SIZE - 1)

  if (error) throw error
  return { rows: (data ?? []) as unknown as JournalEntry[], total: count ?? 0 }
}

/** Sum of one side of an entry, in UZS. */
export function sideTotal(lines: JournalLine[], side: JournalLine['side']): number {
  return lines.filter((l) => l.side === side).reduce((sum, l) => sum + Number(l.amount_uzs), 0)
}
