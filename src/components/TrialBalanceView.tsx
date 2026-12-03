import { useState } from 'react'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { amountFormatter, localName } from '../lib/format'
import {
  defaultPeriod,
  fetchEntities,
  fetchJournalDateRange,
  fetchTrialBalance,
  isBalanced,
  TB_COLUMNS,
  totals,
} from '../lib/trialBalance'
import { useLoad } from '../lib/useLoad'
import { Screen } from './ui'

async function loadSetup() {
  const [entities, range] = await Promise.all([fetchEntities(), fetchJournalDateRange()])
  return { entities, period: defaultPeriod(range) }
}

export function TrialBalanceView() {
  const { t, i18n } = useTranslation()
  const setup = useLoad('tb-setup', loadSetup)
  // null until the user changes a filter; the defaults come from the data.
  const [picked, setPicked] = useState<{ entity?: string; from?: string; to?: string }>({})

  const ready = setup.status === 'ready' ? setup.data : null
  const entity = picked.entity ?? ready?.entities[0]?.code ?? ''
  const from = picked.from ?? ready?.period.from ?? ''
  const to = picked.to ?? ready?.period.to ?? ''
  const valid = entity !== '' && from !== '' && to !== '' && from <= to

  const state = useLoad(`tb:${entity}:${from}:${to}:${valid}`, () =>
    valid ? fetchTrialBalance(entity, from, to) : Promise.resolve([]),
  )
  const fmt = amountFormatter(i18n.language)
  const cell = (n: number) => (n === 0 ? '' : fmt.format(n))

  return (
    <Screen
      title={t('trial_balance.title')}
      hint={t('trial_balance.hint')}
      state={setup.status === 'ready' ? state : setup.status === 'error' ? setup : { status: 'loading' }}
      isEmpty={() => false}
      emptyText=""
    >
      {(rows) => {
        const sum = totals(rows)
        const ok = isBalanced(sum)
        return (
          <>
            <div className="filters">
              <label>
                {t('trial_balance.entity')}
                <select value={entity} onChange={(e) => setPicked({ ...picked, entity: e.target.value })}>
                  {ready?.entities.map((en) => (
                    <option key={en.code} value={en.code}>
                      {localName(en, i18n.language)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('trial_balance.from')}
                <input type="date" value={from} max={to} onChange={(e) => setPicked({ ...picked, from: e.target.value })} />
              </label>
              <label>
                {t('trial_balance.to')}
                <input type="date" value={to} min={from} onChange={(e) => setPicked({ ...picked, to: e.target.value })} />
              </label>
              {rows.length > 0 && (
                <span className={`tag ${ok ? 'tag-posted' : 'tag-rejected'} balance-flag`}>
                  {ok ? <CircleCheck size={14} aria-hidden /> : <CircleAlert size={14} aria-hidden />}
                  {t(ok ? 'trial_balance.balanced' : 'trial_balance.unbalanced')}
                </span>
              )}
            </div>
            {!valid ? (
              <p className="error">{t('trial_balance.invalid_period')}</p>
            ) : rows.length === 0 ? (
              <p>{t('trial_balance.empty')}</p>
            ) : (
              <div className="table-wrap">
                <table className="tb">
                  <thead>
                    <tr>
                      <th rowSpan={2}>{t('accounts.code')}</th>
                      <th rowSpan={2}>{t('accounts.name')}</th>
                      <th colSpan={2} className="group">{t('trial_balance.opening')}</th>
                      <th colSpan={2} className="group">{t('trial_balance.turnover')}</th>
                      <th colSpan={2} className="group">{t('trial_balance.closing')}</th>
                    </tr>
                    <tr>
                      {TB_COLUMNS.map((c) => (
                        <th key={c} className="num">
                          {t(c.endsWith('debit') ? 'journal.debit' : 'journal.credit')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.account_id}>
                        <td className="code">{r.code}</td>
                        <td>{localName(r, i18n.language)}</td>
                        {TB_COLUMNS.map((c) => (
                          <td key={c} className="num">
                            {cell(r[c])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={2}>{t('trial_balance.total')}</td>
                      {TB_COLUMNS.map((c) => (
                        <td key={c} className="num">
                          {fmt.format(sum[c])}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </>
        )
      }}
    </Screen>
  )
}
