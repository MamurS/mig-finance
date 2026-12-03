import { cleanSearch, PAGE_SIZE } from './format'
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
export async function fetchEventsPage(
  page: number,
  opts: { search?: string } = {},
): Promise<{ rows: SourceEvent[]; total: number }> {
  const from = page * PAGE_SIZE
  let q = supabase
    .from('source_events')
    .select(
      `id, external_id, source_system, event_type, event_date, contract_ref,
       amount, currency, amount_uzs, is_demo,
       products ( code ), counterparties ( name_ru, name_en ),
       journal_entries ( id ), exceptions_queue ( status )`,
      { count: 'exact' },
    )
    .eq('is_demo', true)

  const term = cleanSearch(opts.search ?? '')
  if (term) q = q.or(`external_id.ilike.*${term}*,contract_ref.ilike.*${term}*,event_type.ilike.*${term}*`)

  const { data, error, count } = await q
    .order('event_date', { ascending: false })
    .order('id', { ascending: true })
    .range(from, from + PAGE_SIZE - 1)

  if (error) throw error
  return { rows: (data ?? []) as unknown as SourceEvent[], total: count ?? 0 }
}

export interface EventDetail {
  id: string
  external_id: string
  source_system: string
  event_type: string
  event_date: string
  contract_ref: string | null
  amount: number
  currency: string
  exchange_rate: number
  amount_uzs: number
  payload: unknown
  is_demo: boolean
  processed_at: string | null
  created_at: string
  entities: { code: string; name_ru: string; name_en: string; name_uz: string }
  products: { code: string; name_ru: string; name_en: string; name_uz: string } | null
  counterparties: { code: string; name_ru: string; name_en: string } | null
  journal_entries: { id: string; entry_date: string; is_storno: boolean; description_ru: string; description_en: string }[]
  exceptions_queue: { id: string; reason: string; status: ExceptionStatus; created_at: string; resolution_note: string | null }[]
}

export async function fetchEvent(id: string): Promise<EventDetail> {
  const { data, error } = await supabase
    .from('source_events')
    .select(
      `id, external_id, source_system, event_type, event_date, contract_ref,
       amount, currency, exchange_rate, amount_uzs, payload, is_demo, processed_at, created_at,
       entities ( code, name_ru, name_en, name_uz ),
       products ( code, name_ru, name_en, name_uz ),
       counterparties ( code, name_ru, name_en ),
       journal_entries ( id, entry_date, is_storno, description_ru, description_en ),
       exceptions_queue ( id, reason, status, created_at, resolution_note )`,
    )
    .eq('id', id)
    .single()
  if (error) throw error
  return data as unknown as EventDetail
}

export interface ExceptionRow {
  id: string
  reason: string
  status: ExceptionStatus
  created_at: string
  resolution_note: string | null
  source_events: {
    id: string
    external_id: string
    event_type: string
    event_date: string
    contract_ref: string | null
    amount_uzs: number
    is_demo: boolean
  }
}

/** One page of the exceptions queue, newest first. */
export async function fetchExceptionsPage(
  page: number,
  opts: { status?: ExceptionStatus | null; search?: string } = {},
): Promise<{ rows: ExceptionRow[]; total: number }> {
  const from = page * PAGE_SIZE
  let q = supabase
    .from('exceptions_queue')
    .select(
      `id, reason, status, created_at, resolution_note,
       source_events!inner ( id, external_id, event_type, event_date, contract_ref, amount_uzs, is_demo )`,
      { count: 'exact' },
    )
    .eq('source_events.is_demo', true)
  if (opts.status) q = q.eq('status', opts.status)
  const term = cleanSearch(opts.search ?? '')
  if (term) q = q.ilike('reason', `*${term}*`)

  const { data, error, count } = await q.order('created_at', { ascending: false }).range(from, from + PAGE_SIZE - 1)
  if (error) throw error
  return { rows: (data ?? []) as unknown as ExceptionRow[], total: count ?? 0 }
}
