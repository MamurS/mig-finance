import en from '../i18n/locales/en.json'
import ru from '../i18n/locales/ru.json'
import uz from '../i18n/locales/uz.json'

const keys = (o: object, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]))

describe('i18n locales', () => {
  it('en, ru and uz define the same keys', () => {
    expect(keys(ru).sort()).toEqual(keys(en).sort())
    expect(keys(uz).sort()).toEqual(keys(en).sort())
  })
})
