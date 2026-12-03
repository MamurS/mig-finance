import { useEffect, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { useTranslation } from 'react-i18next'
import {
  fetchJournalPage,
  JOURNAL_PAGE_SIZE,
  sideTotal,
  type JournalAccount,
  type JournalEntry,
  type JournalLine,
} from '../lib/journal'

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; entries: JournalEntry[]; total: number }

export function JournalView() {
  const { t, i18n } = useTranslation()
  const [page, setPage] = useState(0)
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    fetchJournalPage(page).then(
      (res) => !cancelled && setState({ status: 'ready', ...res }),
      (err: { message?: string }) => !cancelled && setState({ status: 'error', message: err.message ?? String(err) }),
    )
    return () => {
      cancelled = true
    }
  }, [page])

  const goTo = (p: number) => {
    setState({ status: 'loading' })
    setPage(p)
  }

  const lang = i18n.language
  const amountFmt = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const accountName = (a: JournalAccount) => (lang === 'ru' ? a.name_ru : lang === 'uz' ? a.name_uz : a.name_en)
  const accountsOn = (lines: JournalLine[], side: JournalLine['side']) =>
    lines
      .filter((l) => l.side === side)
      .sort((a, b) => a.line_number - b.line_number)
      .map((l) => (
        <div key={l.line_number}>
          <span className="code">{l.accounts.code}</span> {accountName(l.accounts)}
        </div>
      ))

  const pages = state.status === 'ready' ? Math.max(1, Math.ceil(state.total / JOURNAL_PAGE_SIZE)) : 1

  return (
    <section>
      <h1>{t('journal.title')}</h1>

      {state.status === 'loading' && <p>{t('journal.loading')}</p>}
      {state.status === 'error' && (
        <p role="alert" className="error">
          {t('journal.error')}: {state.message}
        </p>
      )}
      {state.status === 'ready' && state.entries.length === 0 && <p>{t('journal.empty')}</p>}

      {state.status === 'ready' && state.entries.length > 0 && (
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
                {state.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="nowrap">{format(parseISO(e.entry_date), 'dd.MM.yyyy')}</td>
                    <td className="code" title={e.id}>
                      {e.id.slice(0, 8)}
                    </td>
                    <td>{lang === 'ru' ? e.description_ru : e.description_en}</td>
                    <td>{accountsOn(e.journal_lines, 'debit')}</td>
                    <td>{accountsOn(e.journal_lines, 'credit')}</td>
                    <td className="num">{amountFmt.format(sideTotal(e.journal_lines, 'debit'))}</td>
                    <td>{e.is_demo && <span className="badge-demo">DEMO</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <button type="button" disabled={page === 0} onClick={() => goTo(page - 1)}>
              {t('journal.prev')}
            </button>
            <span>{t('journal.page', { page: page + 1, pages })}</span>
            <button type="button" disabled={page + 1 >= pages} onClick={() => goTo(page + 1)}>
              {t('journal.next')}
            </button>
          </div>
        </>
      )}
    </section>
  )
}
