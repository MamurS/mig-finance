import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ControlPanel } from '../components/ui/ControlPanel'
import { DataList, Loader, type Column } from '../components/ui/DataList'
import { Tag } from '../components/ui/Form'
import { currentMapping, fetchAccounts, type AccountRow } from '../lib/accounts'
import { localName } from '../lib/format'
import { useLoad } from '../lib/useLoad'

export function AccountsList() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [search, setSearch] = useState('')
  const [type, setType] = useState<string | null>(null)
  const [groupBy, setGroupBy] = useState<string | null>(null)
  const state = useLoad('accounts', fetchAccounts)

  const columns: Column<AccountRow>[] = [
    { key: 'code', header: t('accounts.code'), render: (a) => <span className="code">{a.code}</span> },
    { key: 'name', header: t('accounts.name'), render: (a) => localName(a, lang) },
    { key: 'type', header: t('accounts.type'), render: (a) => <Tag kind={a.account_type}>{t(`accounts.types.${a.account_type}`)}</Tag> },
    { key: 'nsfo', header: t('accounts.nsfo'), render: (a) => <span className="code">{currentMapping(a.account_mappings_nsfo)?.nsfo_code ?? '—'}</span> },
    {
      key: 'ifrs',
      header: t('accounts.ifrs'),
      render: (a) => {
        const m = currentMapping(a.account_mappings_ifrs)
        return m ? (
          <>
            <span className="code">{m.ifrs_code}</span> {m.ifrs_label_en}
          </>
        ) : (
          '—'
        )
      },
    },
  ]

  // The chart of accounts is small reference data, so it is searched and filtered in the browser.
  const needle = search.toLowerCase()
  const visible = (rows: AccountRow[]) =>
    rows.filter(
      (a) =>
        (!type || a.account_type === type) &&
        (!needle || `${a.code} ${a.name_ru} ${a.name_en} ${a.name_uz}`.toLowerCase().includes(needle)),
    )

  return (
    <>
      <ControlPanel
        crumbs={[{ label: t('nav.accounts') }]}
        search={{ value: search, onChange: setSearch, placeholder: t('accounts.search') }}
        filters={{
          value: type,
          onChange: setType,
          options: ['asset', 'liability', 'equity', 'income', 'expense'].map((k) => ({ key: k, label: t(`accounts.types.${k}`) })),
        }}
        groupBy={{ value: groupBy, onChange: setGroupBy, options: [{ key: 'type', label: t('accounts.type') }] }}
      />
      <Loader state={state}>
        {(rows) => (
          <DataList
            key={groupBy}
            columns={columns}
            rows={visible(rows)}
            rowKey={(a) => a.id}
            group={groupBy ? (a) => ({ key: a.account_type, label: t(`accounts.types.${a.account_type}`) }) : undefined}
            emptyText={t('accounts.empty')}
          />
        )}
      </Loader>
    </>
  )
}
