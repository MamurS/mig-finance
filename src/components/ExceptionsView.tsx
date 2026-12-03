import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchExceptionsPage } from '../lib/events'
import { amountFormatter, formatDate } from '../lib/format'
import { useLoad } from '../lib/useLoad'
import { DemoBadge, Pager, Screen } from './ui'

// Read-only in Phase 1: resolving an exception needs a server-side function and roles (Phase 2).
export function ExceptionsView() {
  const { t, i18n } = useTranslation()
  const [page, setPage] = useState(0)
  const state = useLoad(`exceptions:${page}`, () => fetchExceptionsPage(page))
  const amountFmt = amountFormatter(i18n.language)

  return (
    <Screen
      title={t('exceptions.title')}
      hint={t('exceptions.hint')}
      state={state}
      isEmpty={(d) => d.rows.length === 0}
      emptyText={t('exceptions.empty')}
    >
      {(d) => (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('exceptions.created')}</th>
                  <th>{t('events.external_id')}</th>
                  <th>{t('events.event_type')}</th>
                  <th>{t('events.event_date')}</th>
                  <th className="num">{t('events.amount_uzs')}</th>
                  <th>{t('exceptions.reason')}</th>
                  <th>{t('exceptions.status')}</th>
                  <th>{t('journal.is_demo')}</th>
                </tr>
              </thead>
              <tbody>
                {d.rows.map((x) => (
                  <tr key={x.id}>
                    <td className="nowrap">{formatDate(x.created_at)}</td>
                    <td className="code">{x.source_events.external_id}</td>
                    <td className="code">{x.source_events.event_type}</td>
                    <td className="nowrap">{formatDate(x.source_events.event_date)}</td>
                    <td className="num">{amountFmt.format(Number(x.source_events.amount_uzs))}</td>
                    <td>{x.reason}</td>
                    <td>
                      <span className={`tag tag-${x.status}`}>{t(`exceptions.statuses.${x.status}`)}</span>
                    </td>
                    <td>{x.source_events.is_demo && <DemoBadge />}</td>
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
