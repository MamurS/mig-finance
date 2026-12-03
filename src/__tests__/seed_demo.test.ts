import { readFileSync } from 'node:fs'

const seed = readFileSync(new URL('../../supabase/seed.sql', import.meta.url), 'utf8')
const calls = seed.split('SELECT post_event(').slice(1).map((c) => c.slice(0, c.indexOf(');')))

describe('demo seed', () => {
  it('posts 6 events through post_event()', () => {
    expect(calls).toHaveLength(6)
  })

  it('every seeded event is is_demo = true', () => {
    for (const call of calls) expect(call.trim().endsWith('true')).toBe(true)
  })

  it('corrects the duplicate premium by storno, never by delete or update', () => {
    expect(seed).toContain('SELECT storno_entry(')
    expect(seed).not.toMatch(/\b(DELETE FROM|UPDATE)\s+journal_/i)
  })

  it('external ids are unique', () => {
    const ids = calls.map((c) => c.match(/'([^']+)'/)![1])
    expect(new Set(ids).size).toBe(ids.length)
  })
})
