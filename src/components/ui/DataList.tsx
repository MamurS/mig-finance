import { Fragment, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { amountFormatter, sumAmounts } from '../../lib/format'
import type { Loaded } from '../../lib/useLoad'

export interface Column<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  /** Right-aligned numeric column. */
  num?: boolean
  /** When set, the column gets group subtotals and a footer total. */
  sum?: (row: T) => number
}

/** Loading / error states shared by every view. */
export function Loader<T>({ state, children }: { state: Loaded<T>; children: (data: T) => ReactNode }) {
  const { t } = useTranslation()
  if (state.status === 'loading') return <p className="state">{t('common.loading')}</p>
  if (state.status === 'error')
    return (
      <p role="alert" className="state error">
        {t('common.error')}: {state.message}
      </p>
    )
  return <>{children(state.data)}</>
}

/**
 * List view: a dense table whose rows open a record, optionally folded into
 * collapsible groups with a count and subtotals.
 */
export function DataList<T>(props: {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  group?: (row: T) => { key: string; label: string }
  emptyText: string
}) {
  const { i18n } = useTranslation()
  const [open, setOpen] = useState<Set<string>>(new Set())
  const { columns, rows, group } = props
  const fmt = amountFormatter(i18n.language)
  const hasSums = columns.some((c) => c.sum)

  if (rows.length === 0) return <p className="state">{props.emptyText}</p>

  const sumCell = (c: Column<T>, subset: T[]) => (c.sum ? fmt.format(sumAmounts(subset.map(c.sum))) : '')

  const dataRow = (row: T) => (
    <tr
      key={props.rowKey(row)}
      className={props.onRowClick ? 'clickable' : undefined}
      tabIndex={props.onRowClick ? 0 : undefined}
      onClick={() => props.onRowClick?.(row)}
      onKeyDown={(e) => e.key === 'Enter' && props.onRowClick?.(row)}
    >
      {columns.map((c) => (
        <td key={c.key} className={c.num ? 'num' : undefined}>
          {c.render(row)}
        </td>
      ))}
    </tr>
  )

  let body: ReactNode
  if (group) {
    const groups = new Map<string, { label: string; rows: T[] }>()
    for (const row of rows) {
      const g = group(row)
      if (!groups.has(g.key)) groups.set(g.key, { label: g.label, rows: [] })
      groups.get(g.key)!.rows.push(row)
    }
    body = [...groups.entries()].map(([key, g]) => {
      const isOpen = open.has(key)
      const toggle = () => {
        const next = new Set(open)
        if (isOpen) next.delete(key)
        else next.add(key)
        setOpen(next)
      }
      return (
        <Fragment key={key}>
          <tr className="group-row" tabIndex={0} aria-expanded={isOpen} onClick={toggle} onKeyDown={(e) => e.key === 'Enter' && toggle()}>
            {columns.map((c, i) =>
              i === 0 ? (
                <th key={c.key} scope="rowgroup">
                  {isOpen ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />} {g.label}{' '}
                  <span className="group-count">({g.rows.length})</span>
                </th>
              ) : (
                <td key={c.key} className={c.num ? 'num' : undefined}>
                  {sumCell(c, g.rows)}
                </td>
              ),
            )}
          </tr>
          {isOpen && g.rows.map(dataRow)}
        </Fragment>
      )
    })
  } else {
    body = rows.map(dataRow)
  }

  return (
    <div className="list-wrap">
      <table className="list">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.num ? 'num' : undefined}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{body}</tbody>
        {hasSums && (
          <tfoot>
            <tr>
              {columns.map((c) => (
                <td key={c.key} className={c.num ? 'num' : undefined}>
                  {sumCell(c, rows)}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}
