import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { Breadcrumbs } from '../components/ui/ControlPanel'
import { Loader } from '../components/ui/DataList'
import { DemoBadge, Field, FieldGroup, Notebook, Sheet, StatusBar } from '../components/ui/Form'
import { amountFormatter, formatDate, formatDateTime, localName, shortId } from '../lib/format'
import { fetchEntry, sideTotal } from '../lib/journal'
import { useLoad } from '../lib/useLoad'

export function EntryForm() {
  const { id = '' } = useParams()
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const fmt = amountFormatter(lang)
  const state = useLoad(`entry:${id}`, () => fetchEntry(id))

  return (
    <>
      <div className="control-panel">
        <div className="cp-row">
          <Breadcrumbs items={[{ label: t('nav.entries'), to: '/entries' }, { label: shortId(id) }]} />
        </div>
      </div>
      <Loader state={state}>
        {(e) => {
          const current = e.is_storno ? 'storno' : e.reversed_by ? 'reversed' : 'posted'
          // A regular entry is posted and may later be reversed; a storno is a stage of its own.
          const stages = e.is_storno
            ? [{ key: 'storno', label: t('entries.status_storno') }]
            : [
                { key: 'posted', label: t('entries.status_posted') },
                { key: 'reversed', label: t('entries.status_reversed') },
              ]
          const multiCurrency = e.journal_lines.some((l) => l.currency !== 'UZS')
          return (
            <Sheet
              status={<StatusBar stages={stages} current={current} />}
              title={
                <>
                  <span className="code">{shortId(e.id)}</span> {e.is_demo && <DemoBadge />}
                </>
              }
              subtitle={<p className="sheet-sub">{lang === 'ru' ? e.description_ru : e.description_en}</p>}
            >
              <FieldGroup>
                <Field label={t('journal.entry_date')}>{formatDate(e.entry_date)}</Field>
                <Field label={t('entries.entity')}>{localName(e.entities, lang)}</Field>
                <Field label={t('entries.period')}>
                  {e.accounting_periods.year}-{String(e.accounting_periods.month).padStart(2, '0')} ·{' '}
                  {t(`entries.period_status.${e.accounting_periods.status}`)}
                </Field>
                <Field label={t('entries.source_event')}>
                  {e.source_events && (
                    <Link to={`/events/${e.source_events.id}`}>
                      {e.source_events.external_id}
                    </Link>
                  )}
                </Field>
                <Field label={t('entries.posting_rule')}>
                  {e.posting_rules && (
                    <>
                      <span className="code">{e.posting_rules.event_type}</span>{' '}
                      {lang === 'ru' ? e.posting_rules.description_ru : e.posting_rules.description_en}
                    </>
                  )}
                </Field>
                <Field label={t('entries.created')}>{formatDateTime(e.created_at)}</Field>
                {e.storno_of && (
                  <Field label={t('entries.reverses')}>
                    <Link to={`/entries/${e.storno_of}`} className="code">
                      {shortId(e.storno_of)}
                    </Link>
                  </Field>
                )}
                {e.reversed_by && (
                  <Field label={t('entries.reversed_by')}>
                    <Link to={`/entries/${e.reversed_by}`} className="code">
                      {shortId(e.reversed_by)}
                    </Link>
                  </Field>
                )}
              </FieldGroup>

              <Notebook tab={t('nav.items')}>
                <div className="list-wrap">
                  <table className="list">
                    <thead>
                      <tr>
                        <th>{t('items.account')}</th>
                        <th>{t('items.partner')}</th>
                        <th>{t('items.product')}</th>
                        <th>{t('items.contract')}</th>
                        {multiCurrency && <th className="num">{t('journal.amount')}</th>}
                        <th className="num">{t('journal.debit')}</th>
                        <th className="num">{t('journal.credit')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {e.journal_lines.map((l) => (
                        <tr key={l.id}>
                          <td>
                            <span className="code">{l.accounts.code}</span> {localName(l.accounts, lang)}
                          </td>
                          <td>{l.counterparties ? localName(l.counterparties, lang) : ''}</td>
                          <td>{l.products?.code}</td>
                          <td>{l.contract_ref}</td>
                          {multiCurrency && (
                            <td className="num">
                              {fmt.format(Number(l.amount))} {l.currency} × {Number(l.exchange_rate)}
                            </td>
                          )}
                          <td className="num">{l.side === 'debit' ? fmt.format(Number(l.amount_uzs)) : ''}</td>
                          <td className="num">{l.side === 'credit' ? fmt.format(Number(l.amount_uzs)) : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={multiCurrency ? 5 : 4} />
                        <td className="num">{fmt.format(sideTotal(e.journal_lines, 'debit'))}</td>
                        <td className="num">{fmt.format(sideTotal(e.journal_lines, 'credit'))}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </Notebook>
            </Sheet>
          )
        }}
      </Loader>
    </>
  )
}
