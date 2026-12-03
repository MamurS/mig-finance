import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ControlPanel } from '../components/ui/ControlPanel'
import { DataList, Loader, type Column } from '../components/ui/DataList'
import { DemoBadge, Tag } from '../components/ui/Form'
import { eventOutcome, fetchEventsPage, type SourceEvent } from '../lib/events'
import { amountFormatter, formatDate, localName } from '../lib/format'
import { useLoad } from '../lib/useLoad'

export function EventsList() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const lang = i18n.language
  const fmt = amountFormatter(lang)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [groupBy, setGroupBy] = useState<string | null>(null)
  const state = useLoad(`events:${page}:${search}`, () => fetchEventsPage(page, { search }))

  const columns: Column<SourceEvent>[] = [
    { key: 'date', header: t('events.event_date'), render: (e) => <span className="nowrap">{formatDate(e.event_date)}</span> },
    { key: 'ext', header: t('events.external_id'), render: (e) => <span className="code">{e.external_id}</span> },
    { key: 'source', header: t('events.source'), render: (e) => e.source_system },
    { key: 'type', header: t('events.event_type'), render: (e) => <span className="code">{e.event_type}</span> },
    { key: 'product', header: t('events.product'), render: (e) => e.products?.code },
    { key: 'partner', header: t('events.counterparty'), render: (e) => (e.counterparties ? localName(e.counterparties, lang) : '') },
    {
      key: 'amount',
      header: t('events.amount'),
      num: true,
      render: (e) => `${fmt.format(Number(e.amount))} ${e.currency}`,
    },
    { key: 'uzs', header: t('events.amount_uzs'), num: true, sum: (e) => Number(e.amount_uzs), render: (e) => fmt.format(Number(e.amount_uzs)) },
    {
      key: 'outcome',
      header: t('events.outcome'),
      render: (e) => <Tag kind={eventOutcome(e)}>{t(`events.outcomes.${eventOutcome(e)}`)}</Tag>,
    },
    { key: 'demo', header: t('journal.is_demo'), render: (e) => e.is_demo && <DemoBadge /> },
  ]

  const groups: Record<string, (e: SourceEvent) => { key: string; label: string }> = {
    type: (e) => ({ key: e.event_type, label: e.event_type }),
    source: (e) => ({ key: e.source_system, label: e.source_system }),
    outcome: (e) => ({ key: eventOutcome(e), label: t(`events.outcomes.${eventOutcome(e)}`) }),
    product: (e) => (e.products ? { key: e.products.code, label: e.products.code } : { key: '', label: t('common.none') }),
  }

  return (
    <>
      <ControlPanel
        crumbs={[{ label: t('nav.events') }]}
        search={{
          value: search,
          onChange: (v) => {
            setSearch(v)
            setPage(0)
          },
          placeholder: t('events.search'),
        }}
        groupBy={{
          value: groupBy,
          onChange: setGroupBy,
          options: [
            { key: 'type', label: t('events.event_type') },
            { key: 'source', label: t('events.source') },
            { key: 'outcome', label: t('events.outcome') },
            { key: 'product', label: t('events.product') },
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
            rowKey={(e) => e.id}
            onRowClick={(e) => navigate(`/events/${e.id}`)}
            group={groupBy ? groups[groupBy] : undefined}
            emptyText={t('events.empty')}
          />
        )}
      </Loader>
    </>
  )
}
