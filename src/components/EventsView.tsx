import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { eventOutcome, fetchEventsPage } from '../lib/events'
import { amountFormatter, formatDate, localName } from '../lib/format'
import { useLoad } from '../lib/useLoad'
import { DemoBadge, Pager, Screen } from './ui'

export function EventsView() {
  const { t, i18n } = useTranslation()
  const [page, setPage] = useState(0)
  const state = useLoad(`events:${page}`, () => fetchEventsPage(page))
  const amountFmt = amountFormatter(i18n.language)

  return (
    <Screen
      title={t('events.title')}
      hint={t('events.hint')}
      state={state}
      isEmpty={(d) => d.rows.length === 0}
      emptyText={t('events.empty')}
    >
      {(d) => (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('events.event_date')}</th>
                  <th>{t('events.external_id')}</th>
                  <th>{t('events.source')}</th>
                  <th>{t('events.event_type')}</th>
                  <th>{t('events.product')}</th>
                  <th>{t('events.counterparty')}</th>
                  <th className="num">{t('events.amount')}</th>
                  <th className="num">{t('events.amount_uzs')}</th>
                  <th>{t('events.outcome')}</th>
                  <th>{t('journal.is_demo')}</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((e) => {
                  const outcome = eventOutcome(e)
                  return (
                    <tr key={e.id}>
                      <td className="nowrap">{formatDate(e.event_date)}</td>
                      <td className="code">{e.external_id}</td>
                      <td>{e.source_system}</td>
                      <td className="code">{e.event_type}</td>
                      <td>{e.products?.code ?? '—'}</td>
                      <td>{e.counterparties ? localName(e.counterparties, i18n.language) : '—'}</td>
                      <td className="num">
                        {amountFmt.format(Number(e.amount))} {e.currency}
                      </td>
                      <td className="num">{amountFmt.format(Number(e.amount_uzs))}</td>
                      <td>
                        <span className={`tag tag-${outcome}`}>{t(`events.outcomes.${outcome}`)}</span>
                      </td>
                      <td>{e.is_demo && <DemoBadge />}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pager page={page} total={d.total} onPage={setPage} />
        </>
      )}
    </Screen>
  )
}
