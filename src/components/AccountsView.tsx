import { useTranslation } from 'react-i18next'
import { currentMapping, fetchAccounts } from '../lib/accounts'
import { localName } from '../lib/format'
import { useLoad } from '../lib/useLoad'
import { Screen } from './ui'

export function AccountsView() {
  const { t, i18n } = useTranslation()
  const state = useLoad('accounts', fetchAccounts)

  return (
    <Screen
      title={t('accounts.title')}
      hint={t('accounts.hint')}
      state={state}
      isEmpty={(rows) => rows.length === 0}
      emptyText={t('accounts.empty')}
    >
      {(rows) => (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('accounts.code')}</th>
                <th>{t('accounts.name')}</th>
                <th>{t('accounts.type')}</th>
                <th>{t('accounts.nsfo')}</th>
                <th>{t('accounts.ifrs')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const nsfo = currentMapping(a.account_mappings_nsfo)
                const ifrs = currentMapping(a.account_mappings_ifrs)
                return (
                  <tr key={a.id} className={a.is_active ? undefined : 'inactive'}>
                    <td className="code">{a.code}</td>
                    <td>{localName(a, i18n.language)}</td>
                    <td>
                      <span className={`tag tag-${a.account_type}`}>{t(`accounts.types.${a.account_type}`)}</span>
                    </td>
                    <td className="code">{nsfo?.nsfo_code ?? '—'}</td>
                    <td>
                      {ifrs ? (
                        <>
                          <span className="code">{ifrs.ifrs_code}</span> {ifrs.ifrs_label_en}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Screen>
  )
}
