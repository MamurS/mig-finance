import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ControlPanel } from '../components/ui/ControlPanel'
import { DataList, Loader, type Column } from '../components/ui/DataList'
import { DemoBadge, Tag } from '../components/ui/Form'
import { fetchExceptionsPage, type ExceptionRow, type ExceptionStatus } from '../lib/events'
import { amountFormatter, formatDate } from '../lib/format'
import { useLoad } from '../lib/useLoad'

const STATUSES: ExceptionStatus[] = ['pending', 'approved', 'rejected', 'overridden']

// Read-only in Phase 1: resolving an exception needs a server-side function and roles (Phase 2).
export function ExceptionsList() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const fmt = amountFormatter(i18n.language)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [groupBy, setGroupBy] = useState<string | null>(null)
  const state = useLoad(`exceptions:${page}:${status}:${search}`, () =>
    fetchExceptionsPage(page, { status: status as ExceptionStatus | null, search }),
  )

  const columns: Column<ExceptionRow>[] = [
    { key: 'created', header: t('exceptions.created'), render: (x) => <span className="nowrap">{formatDate(x.created_at)}</span> },
    { key: 'ext', header: t('events.external_id'), render: (x) => <span className="code">{x.source_events.external_id}</span> },
    { key: 'type', header: t('events.event_type'), render: (x) => <span className="code">{x.source_events.event_type}</span> },
    { key: 'date', header: t('events.event_date'), render: (x) => <span className="nowrap">{formatDate(x.source_events.event_date)}</span> },
    {
      key: 'uzs',
      header: t('events.amount_uzs'),
      num: true,
      sum: (x) => Number(x.source_events.amount_uzs),
      render: (x) => fmt.format(Number(x.source_events.amount_uzs)),
    },
    { key: 'reason', header: t('exceptions.reason'), render: (x) => x.reason },
    { key: 'status', header: t('exceptions.status'), render: (x) => <Tag kind={x.status}>{t(`exceptions.statuses.${x.status}`)}</Tag> },
    { key: 'demo', header: t('journal.is_demo'), render: (x) => x.source_events.is_demo && <DemoBadge /> },
  ]

  const groups: Record<string, (x: ExceptionRow) => { key: string; label: string }> = {
    status: (x) => ({ key: x.status, label: t(`exceptions.statuses.${x.status}`) }),
    type: (x) => ({ key: x.source_events.event_type, label: x.source_events.event_type }),
  }

  return (
    <>
      <ControlPanel
        crumbs={[{ label: t('nav.exceptions') }]}
        search={{
          value: search,
          onChange: (v) => {
            setSearch(v)
            setPage(0)
          },
          placeholder: t('exceptions.search'),
        }}
        filters={{
          value: status,
          onChange: (v) => {
            setStatus(v)
            setPage(0)
          },
          options: STATUSES.map((s) => ({ key: s, label: t(`exceptions.statuses.${s}`) })),
        }}
        groupBy={{
          value: groupBy,
          onChange: setGroupBy,
          options: [
            { key: 'status', label: t('exceptions.status') },
            { key: 'type', label: t('events.event_type') },
          ],
        }}
        pager={state.status === 'ready' ? { page, total: state.data.total, onPage: setPage } : undefined}
      />
      <Loader state={state}>
        {(d) => (
          <DataList
            key={groupBy}
            columns={columns}
            rows={d.rows}
            rowKey={(x) => x.id}
            onRowClick={(x) => navigate(`/events/${x.source_events.id}`)}
            group={groupBy ? groups[groupBy] : undefined}
            emptyText={t('exceptions.empty')}
          />
        )}
      </Loader>
    </>
  )
}
