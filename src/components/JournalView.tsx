import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { amountFormatter, formatDate, localName } from '../lib/format'
import { fetchJournalPage, sideTotal, type JournalLine } from '../lib/journal'
import { useLoad } from '../lib/useLoad'
import { DemoBadge, Pager, Screen } from './ui'

export function JournalView() {
  const { t, i18n } = useTranslation()
  const [page, setPage] = useState(0)
  const state = useLoad(`journal:${page}`, () => fetchJournalPage(page))

  const lang = i18n.language
  const amountFmt = amountFormatter(lang)
  const accountsOn = (lines: JournalLine[], side: JournalLine['side']) =>
    lines
      .filter((l) => l.side === side)
      .sort((a, b) => a.line_number - b.line_number)
      .map((l) => (
        <div key={l.line_number}>
          <span className="code">{l.accounts.code}</span> {localName(l.accounts, lang)}
        </div>
      ))

  return (
    <Screen title={t('journal.title')} state={state} isEmpty={(d) => d.rows.length === 0} emptyText={t('journal.empty')}>
      {(d) => (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('journal.entry_date')}</th>
                  <th>{t('journal.entry_no')}</th>
                  <th>{t('journal.description')}</th>
                  <th>{t('journal.debit')}</th>
                  <th>{t('journal.credit')}</th>
                  <th className="num">{t('journal.amount_uzs')}</th>
                  <th>{t('journal.is_demo')}</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((e) => (
                  <tr key={e.id}>
                    <td className="nowrap">{formatDate(e.entry_date)}</td>
                    <td className="code" title={e.id}>
                      {e.id.slice(0, 8)}
                    </td>
                    <td>
                      {e.is_storno && (
                        <span className="tag tag-rejected storno" title={e.storno_of ?? undefined}>
                          {t('journal.storno_of', { id: e.storno_of?.slice(0, 8) })}
                        </span>
                      )}
                      {lang === 'ru' ? e.description_ru : e.description_en}
                    </td>
                    <td>{accountsOn(e.journal_lines, 'debit')}</td>
                    <td>{accountsOn(e.journal_lines, 'credit')}</td>
                    <td className="num">{amountFmt.format(sideTotal(e.journal_lines, 'debit'))}</td>
                    <td>{e.is_demo && <DemoBadge />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} total={d.total} onPage={setPage} />
        </>
      )}
    </Screen>
  )
}
