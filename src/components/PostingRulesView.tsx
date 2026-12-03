import { useTranslation } from 'react-i18next'
import { formatDate, localName } from '../lib/format'
import { fetchPostingRules } from '../lib/postingRules'
import { useLoad } from '../lib/useLoad'
import { Screen } from './ui'

export function PostingRulesView() {
  const { t, i18n } = useTranslation()
  const state = useLoad('posting-rules', fetchPostingRules)
  const lang = i18n.language

  return (
    <Screen
      title={t('posting_rules.title')}
      hint={t('posting_rules.hint')}
      state={state}
      isEmpty={(rows) => rows.length === 0}
      emptyText={t('posting_rules.empty')}
    >
      {(rows) => (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('events.event_type')}</th>
                <th>{t('journal.description')}</th>
                <th>{t('journal.debit')}</th>
                <th>{t('journal.credit')}</th>
                <th>{t('posting_rules.valid')}</th>
                <th>{t('posting_rules.approval')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="code">{r.event_type}</td>
                  <td>{lang === 'ru' ? r.description_ru : r.description_en}</td>
                  <td>
                    <span className="code">{r.debit.code}</span> {localName(r.debit, lang)}
                  </td>
                  <td>
                    <span className="code">{r.credit.code}</span> {localName(r.credit, lang)}
                  </td>
                  <td className="nowrap">
                    {formatDate(r.valid_from)} — {r.valid_to ? formatDate(r.valid_to) : '…'}
                  </td>
                  <td>
                    <span className={`tag ${r.approved_at ? 'tag-approved' : 'tag-pending'}`}>
                      {t(r.approved_at ? 'posting_rules.approved' : 'posting_rules.not_approved')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Screen>
  )
}
