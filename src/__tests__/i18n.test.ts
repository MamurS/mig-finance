import en from '../i18n/locales/en.json'
import ru from '../i18n/locales/ru.json'
import uz from '../i18n/locales/uz.json'

const keys = (o: object, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    // Plural forms (_one, _few, _many, _other) differ per language by design; compare the base key.
    typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k.replace(/_(one|few|many|other)$/, '')}`],
  )

describe('i18n locales', () => {
  it('en, ru and uz define the same keys', () => {
    const set = (o: object) => [...new Set(keys(o))].sort()
    expect(set(ru)).toEqual(set(en))
    expect(set(uz)).toEqual(set(en))
  })
})
