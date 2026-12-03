import { useState } from 'react'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ControlPanel } from '../components/ui/ControlPanel'
import { Loader } from '../components/ui/DataList'
import { Tag } from '../components/ui/Form'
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

async function loadSetup() {
  const [entities, range] = await Promise.all([fetchEntities(), fetchJournalDateRange()])
  return { entities, period: defaultPeriod(range) }
}

export function TrialBalance() {
  const { t, i18n } = useTranslation()
  const setup = useLoad('tb-setup', loadSetup)
  // Empty until the user changes a filter; the defaults come from the data.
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
  const balanced = state.status === 'ready' && state.data.length > 0 ? isBalanced(totals(state.data)) : null

  return (
    <>
      <ControlPanel crumbs={[{ label: t('nav.trial_balance') }]}>
        <label className="cp-field">
          {t('trial_balance.entity')}
          <select value={entity} onChange={(e) => setPicked({ ...picked, entity: e.target.value })}>
            {ready?.entities.map((en) => (
              <option key={en.code} value={en.code}>
                {localName(en, i18n.language)}
              </option>
            ))}
          </select>
        </label>
        <label className="cp-field">
          {t('trial_balance.from')}
          <input type="date" value={from} max={to} onChange={(e) => setPicked({ ...picked, from: e.target.value })} />
        </label>
        <label className="cp-field">
          {t('trial_balance.to')}
          <input type="date" value={to} min={from} onChange={(e) => setPicked({ ...picked, to: e.target.value })} />
        </label>
        {balanced !== null && (
          <Tag kind={balanced ? 'posted' : 'rejected'}>
            {balanced ? <CircleCheck size={14} aria-hidden /> : <CircleAlert size={14} aria-hidden />}{' '}
            {t(balanced ? 'trial_balance.balanced' : 'trial_balance.unbalanced')}
          </Tag>
        )}
      </ControlPanel>
      <p className="report-note">{t('trial_balance.hint')}</p>
      <Loader state={setup.status === 'ready' ? state : setup.status === 'error' ? setup : { status: 'loading' }}>
        {(rows) => {
          if (!valid) return <p className="state error">{t('trial_balance.invalid_period')}</p>
          if (rows.length === 0) return <p className="state">{t('trial_balance.empty')}</p>
          const sum = totals(rows)
          return (
            <div className="list-wrap">
              <table className="list tb">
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
                          {r[c] === 0 ? '' : fmt.format(r[c])}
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
          )
        }}
      </Loader>
    </>
  )
}
