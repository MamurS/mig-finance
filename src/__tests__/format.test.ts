import { cleanSearch, monthOf, shortId, sumAmounts } from '../lib/format'

describe('cleanSearch', () => {
  it('drops characters that have meaning in a PostgREST or-filter', () => {
    expect(cleanSearch('TCI-2024,is_demo.eq.false)')).toBe('TCI-2024 is_demo.eq.false')
    expect(cleanSearch('50% (net) *')).toBe('50 net')
  })
  it('keeps ordinary text, including Cyrillic', () => {
    expect(cleanSearch('  Сторно  премии ')).toBe('Сторно премии')
  })
})

describe('sumAmounts', () => {
  it('adds money without floating point drift', () => {
    expect(sumAmounts([0.1, 0.2])).toBe(0.3)
    expect(sumAmounts([12_000_000, 50_000_000.55])).toBe(62_000_000.55)
  })
})

describe('labels', () => {
  it('groups dates by month and shortens ids', () => {
    expect(monthOf('2024-03-15')).toBe('2024-03')
    expect(shortId('8b889f41-0000-4000-8000-000000000000')).toBe('8B889F41')
  })
})
