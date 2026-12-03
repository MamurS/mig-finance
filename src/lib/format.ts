import { format, parseISO } from 'date-fns'

export const PAGE_SIZE = 50

export const formatDate = (iso: string) => format(parseISO(iso), 'dd.MM.yyyy')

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
