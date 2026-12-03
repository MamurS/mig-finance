import { currentMapping } from '../lib/accounts'
import { eventOutcome } from '../lib/events'

vi.mock('../lib/supabase', () => ({ supabase: {} }))

describe('eventOutcome', () => {
  it('is posted when the event produced a journal entry', () => {
    expect(eventOutcome({ journal_entries: [{ id: 'e1' }], exceptions_queue: [] })).toBe('posted')
  })
  it('is exception when the event sits in the exceptions queue', () => {
    expect(eventOutcome({ journal_entries: [], exceptions_queue: [{ status: 'pending' }] })).toBe('exception')
  })
  it('is unprocessed when neither exists', () => {
    expect(eventOutcome({ journal_entries: [], exceptions_queue: [] })).toBe('unprocessed')
  })
})

describe('currentMapping', () => {
  it('picks the open-ended mapping, not an expired one', () => {
    const rows = [
      { code: 'old', valid_to: '2024-12-31' },
      { code: 'new', valid_to: null },
    ]
    expect(currentMapping(rows)?.code).toBe('new')
  })
  it('is undefined when every mapping has expired', () => {
    expect(currentMapping([{ valid_to: '2024-12-31' }])).toBeUndefined()
  })
})
