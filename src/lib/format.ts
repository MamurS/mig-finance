import { format, parseISO } from 'date-fns'

export const PAGE_SIZE = 50

export const formatDate = (iso: string) => format(parseISO(iso), 'dd.MM.yyyy')
export const formatDateTime = (iso: string) => format(parseISO(iso), 'dd.MM.yyyy HH:mm')

/** '2024-03-15' → '2024-03', used as a group key. */
export const monthOf = (iso: string) => iso.slice(0, 7)

export function amountFormatter(lang: string) {
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

/** Picks name_ru / name_uz / name_en for the current language, falling back to English. */
export function localName(o: { name_ru: string; name_en: string; name_uz?: string }, lang: string): string {
  if (lang === 'ru') return o.name_ru
  if (lang === 'uz' && o.name_uz) return o.name_uz
  return o.name_en
}

/** Short, human-readable reference for a UUID-keyed record. */
export const shortId = (id: string) => id.slice(0, 8).toUpperCase()

/**
 * Makes user text safe to embed in a PostgREST `or=(col.ilike.*term*)` filter:
 * the characters that have meaning in that syntax are dropped.
 */
export function cleanSearch(term: string): string {
  return term.replace(/[,()*%\\"]/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Adds amounts in tiyin (1/100 UZS) so floating point cannot drift. */
export function sumAmounts(values: number[]): number {
  return values.reduce((sum, v) => sum + Math.round(Number(v) * 100), 0) / 100
}
