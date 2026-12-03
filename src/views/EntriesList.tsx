import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ControlPanel } from '../components/ui/ControlPanel'
import { DataList, Loader, type Column } from '../components/ui/DataList'
import { DemoBadge, Tag } from '../components/ui/Form'
import { amountFormatter, formatDate, localName, monthOf, shortId } from '../lib/format'
import { fetchJournalPage, sideTotal, type JournalEntry, type JournalLine, type StornoFilter } from '../lib/journal'
import { useLoad } from '../lib/useLoad'

export function EntriesList() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const lang = i18n.language
  const fmt = amountFormatter(lang)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<string | null>(null)
  const [groupBy, setGroupBy] = useState<string | null>(null)
  const storno: StornoFilter = filter === 'storno' ? 'only' : filter === 'regular' ? 'exclude' : 'all'
  const state = useLoad(`entries:${page}:${search}:${storno}`, () => fetchJournalPage(page, { search, storno }))

  const accountsOn = (lines: JournalLine[], side: JournalLine['side']) =>
    lines
      .filter((l) => l.side === side)
      .sort((a, b) => a.line_number - b.line_number)
      .map((l) => (
        <div key={l.line_number}>
          <span className="code">{l.accounts.code}</span> {localName(l.accounts, lang)}
        </div>
      ))

  const columns: Column<JournalEntry>[] = [
    { key: 'date', header: t('journal.entry_date'), render: (e) => <span className="nowrap">{formatDate(e.entry_date)}</span> },
    { key: 'no', header: t('journal.entry_no'), render: (e) => <span className="code">{shortId(e.id)}</span> },
    {
      key: 'desc',
      header: t('journal.description'),
      render: (e) => (
        <>
          {e.is_storno && <Tag kind="rejected">{t('entries.kind_storno')}</Tag>} {lang === 'ru' ? e.description_ru : e.description_en}
        </>
      ),
    },
    { key: 'debit', header: t('journal.debit'), render: (e) => accountsOn(e.journal_lines, 'debit') },
    { key: 'credit', header: t('journal.credit'), render: (e) => accountsOn(e.journal_lines, 'credit') },
    {
      key: 'amount',
      header: t('journal.amount_uzs'),
      num: true,
      sum: (e) => sideTotal(e.journal_lines, 'debit'),
      render: (e) => fmt.format(sideTotal(e.journal_lines, 'debit')),
    },
    { key: 'demo', header: t('journal.is_demo'), render: (e) => e.is_demo && <DemoBadge /> },
  ]

  const group =
    groupBy === 'month'
      ? (e: JournalEntry) => ({ key: monthOf(e.entry_date), label: monthOf(e.entry_date) })
      : groupBy === 'kind'
        ? (e: JournalEntry) =>
            e.is_storno ? { key: 's', label: t('entries.kind_storno') } : { key: 'r', label: t('entries.kind_regular') }
        : undefined

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(0)
  }

  return (
    <>
      <ControlPanel
        crumbs={[{ label: t('nav.entries') }]}
        search={{ value: search, onChange: reset(setSearch), placeholder: t('entries.search') }}
        filters={{
          value: filter,
          onChange: reset(setFilter),
          options: [
            { key: 'regular', label: t('entries.filter_regular') },
            { key: 'storno', label: t('entries.filter_storno') },
          ],
        }}
        groupBy={{
          value: groupBy,
          onChange: setGroupBy,
          options: [
            { key: 'month', label: t('common.month') },
            { key: 'kind', label: t('entries.group_kind') },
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
            onRowClick={(e) => navigate(`/entries/${e.id}`)}
            group={group}
            emptyText={t('journal.empty')}
          />
        )}
      </Loader>
    </>
  )
}
