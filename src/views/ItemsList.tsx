import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ControlPanel } from '../components/ui/ControlPanel'
import { DataList, Loader, type Column } from '../components/ui/DataList'
import { amountFormatter, formatDate, localName, monthOf, shortId } from '../lib/format'
import { fetchItemsPage, type JournalItem } from '../lib/journal'
import { useLoad } from '../lib/useLoad'

export function ItemsList() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const lang = i18n.language
  const fmt = amountFormatter(lang)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<string | null>(null)
  const [groupBy, setGroupBy] = useState<string | null>(null)
  const side = filter === 'debit' || filter === 'credit' ? filter : null
  const state = useLoad(`items:${page}:${search}:${side}`, () => fetchItemsPage(page, { search, side }))

  const amount = (i: JournalItem, s: JournalItem['side']) => (i.side === s ? Number(i.amount_uzs) : 0)
  const columns: Column<JournalItem>[] = [
    { key: 'date', header: t('journal.entry_date'), render: (i) => <span className="nowrap">{formatDate(i.journal_entries.entry_date)}</span> },
    { key: 'entry', header: t('items.entry'), render: (i) => <span className="code">{shortId(i.journal_entries.id)}</span> },
    {
      key: 'account',
      header: t('items.account'),
      render: (i) => (
        <>
          <span className="code">{i.accounts.code}</span> {localName(i.accounts, lang)}
        </>
      ),
    },
    { key: 'partner', header: t('items.partner'), render: (i) => (i.counterparties ? localName(i.counterparties, lang) : '') },
    { key: 'label', header: t('items.label'), render: (i) => (lang === 'ru' ? i.journal_entries.description_ru : i.journal_entries.description_en) },
    { key: 'debit', header: t('journal.debit'), num: true, sum: (i) => amount(i, 'debit'), render: (i) => (i.side === 'debit' ? fmt.format(Number(i.amount_uzs)) : '') },
    { key: 'credit', header: t('journal.credit'), num: true, sum: (i) => amount(i, 'credit'), render: (i) => (i.side === 'credit' ? fmt.format(Number(i.amount_uzs)) : '') },
  ]

  const groups: Record<string, (i: JournalItem) => { key: string; label: string }> = {
    account: (i) => ({ key: i.accounts.code, label: `${i.accounts.code} ${localName(i.accounts, lang)}` }),
    partner: (i) =>
      i.counterparties
        ? { key: i.counterparties.name_en, label: localName(i.counterparties, lang) }
        : { key: '', label: t('common.none') },
    product: (i) => (i.products ? { key: i.products.code, label: i.products.code } : { key: '', label: t('common.none') }),
    month: (i) => ({ key: monthOf(i.journal_entries.entry_date), label: monthOf(i.journal_entries.entry_date) }),
  }

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(0)
  }

  return (
    <>
      <ControlPanel
        crumbs={[{ label: t('nav.items') }]}
        search={{ value: search, onChange: reset(setSearch), placeholder: t('items.search') }}
        filters={{
          value: filter,
          onChange: reset(setFilter),
          options: [
            { key: 'debit', label: t('journal.debit') },
            { key: 'credit', label: t('journal.credit') },
          ],
        }}
        groupBy={{
          value: groupBy,
          onChange: setGroupBy,
          options: [
            { key: 'account', label: t('items.account') },
            { key: 'partner', label: t('items.partner') },
            { key: 'product', label: t('items.product') },
            { key: 'month', label: t('common.month') },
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
            rowKey={(i) => i.id}
            onRowClick={(i) => navigate(`/entries/${i.journal_entries.id}`)}
            group={groupBy ? groups[groupBy] : undefined}
            emptyText={t('items.empty')}
          />
        )}
      </Loader>
    </>
  )
}
