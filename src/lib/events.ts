import { PAGE_SIZE } from './format'
import { supabase } from './supabase'

export type ExceptionStatus = 'pending' | 'approved' | 'rejected' | 'overridden'

export interface SourceEvent {
  id: string
  external_id: string
  source_system: string
  event_type: string
  event_date: string
  contract_ref: string | null
  amount: number
  currency: string
  amount_uzs: number
  is_demo: boolean
  products: { code: string } | null
  counterparties: { name_ru: string; name_en: string } | null
  journal_entries: { id: string }[]
  exceptions_queue: { status: ExceptionStatus }[]
}

export type EventOutcome = 'posted' | 'exception' | 'unprocessed'

/** What happened to an event: it produced a journal entry, or it is waiting in the exceptions queue. */
export function eventOutcome(e: Pick<SourceEvent, 'journal_entries' | 'exceptions_queue'>): EventOutcome {
  if (e.journal_entries.length > 0) return 'posted'
  if (e.exceptions_queue.length > 0) return 'exception'
  return 'unprocessed'
}

/** One page of source events, newest first. Phase 1: demo events only. */
export async function fetchEventsPage(page: number): Promise<{ rows: SourceEvent[]; total: number }> {
  const from = page * PAGE_SIZE
  const { data, error, count } = await supabase
    .from('source_events')
    .select(
      `id, external_id, source_system, event_type, event_date, contract_ref,
       amount, currency, amount_uzs, is_demo,
       products ( code ), counterparties ( name_ru, name_en ),
       journal_entries ( id ), exceptions_queue ( status )`,
      { count: 'exact' },
    )
    .eq('is_demo', true)
    .order('event_date', { ascending: false })
    .order('id', { ascending: true })
    .range(from, from + PAGE_SIZE - 1)

  if (error) throw error
  return { rows: (data ?? []) as unknown as SourceEvent[], total: count ?? 0 }
}

export interface ExceptionRow {
  id: string
  reason: string
  status: ExceptionStatus
  created_at: string
  resolution_note: string | null
  source_events: {
    external_id: string
    event_type: string
    event_date: string
    contract_ref: string | null
    amount_uzs: number
    is_demo: boolean
  }
}

/** One page of the exceptions queue, pending first. */
export async function fetchExceptionsPage(page: number): Promise<{ rows: ExceptionRow[]; total: number }> {
  const from = page * PAGE_SIZE
  const { data, error, count } = await supabase
    .from('exceptions_queue')
    .select(
      `id, reason, status, created_at, resolution_note,
       source_events!inner ( external_id, event_type, event_date, contract_ref, amount_uzs, is_demo )`,
      { count: 'exact' },
    )
    .eq('source_events.is_demo', true)
    .order('created_at', { ascending: false })
    .range(from, from + PAGE_SIZE - 1)

  if (error) throw error
  return { rows: (data ?? []) as unknown as ExceptionRow[], total: count ?? 0 }
}
