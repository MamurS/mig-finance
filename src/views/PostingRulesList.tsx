import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ControlPanel } from '../components/ui/ControlPanel'
import { DataList, Loader, type Column } from '../components/ui/DataList'
import { Tag } from '../components/ui/Form'
import { formatDate, localName } from '../lib/format'
import { fetchPostingRules, type PostingRule } from '../lib/postingRules'
import { useLoad } from '../lib/useLoad'

export function PostingRulesList() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<string | null>(null)
  const state = useLoad('posting-rules', fetchPostingRules)

  const account = (a: PostingRule['debit']) => (
    <>
      <span className="code">{a.code}</span> {localName(a, lang)}
    </>
  )
  const columns: Column<PostingRule>[] = [
    { key: 'type', header: t('events.event_type'), render: (r) => <span className="code">{r.event_type}</span> },
    { key: 'desc', header: t('journal.description'), render: (r) => (lang === 'ru' ? r.description_ru : r.description_en) },
    { key: 'debit', header: t('journal.debit'), render: (r) => account(r.debit) },
    { key: 'credit', header: t('journal.credit'), render: (r) => account(r.credit) },
    {
      key: 'valid',
      header: t('posting_rules.valid'),
      render: (r) => (
        <span className="nowrap">
          {formatDate(r.valid_from)} — {r.valid_to ? formatDate(r.valid_to) : '…'}
        </span>
      ),
    },
    {
      key: 'approval',
      header: t('posting_rules.approval'),
      render: (r) => (
        <Tag kind={r.approved_at ? 'approved' : 'pending'}>
          {t(r.approved_at ? 'posting_rules.approved' : 'posting_rules.not_approved')}
        </Tag>
      ),
    },
  ]

  const needle = search.toLowerCase()
  const visible = (rows: PostingRule[]) =>
    rows.filter(
      (r) =>
        (!filter || (filter === 'approved') === Boolean(r.approved_at)) &&
        (!needle || `${r.event_type} ${r.description_ru} ${r.description_en}`.toLowerCase().includes(needle)),
    )

  return (
    <>
      <ControlPanel
        crumbs={[{ label: t('nav.posting_rules') }]}
        search={{ value: search, onChange: setSearch, placeholder: t('posting_rules.search') }}
        filters={{
          value: filter,
          onChange: setFilter,
          options: [
            { key: 'approved', label: t('posting_rules.approved') },
            { key: 'not_approved', label: t('posting_rules.not_approved') },
          ],
        }}
      />
      <Loader state={state}>
        {(rows) => <DataList columns={columns} rows={visible(rows)} rowKey={(r) => r.id} emptyText={t('posting_rules.empty')} />}
      </Loader>
    </>
  )
}
