import { useState, type ReactNode } from 'react'
import { Check, ChevronLeft, ChevronRight, Filter, Layers, Search, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PAGE_SIZE } from '../../lib/format'
import { Dropdown } from './Dropdown'

export interface Crumb {
  label: string
  to?: string
}

export interface Option {
  key: string
  label: string
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <h1 className="breadcrumbs">
      {items.map((c, i) => (
        <span key={i}>
          {i > 0 && <span className="sep">/</span>}
          {c.to ? <Link to={c.to}>{c.label}</Link> : <span className="current">{c.label}</span>}
        </span>
      ))}
    </h1>
  )
}

/** "1-50 / 132" with previous / next arrows. */
export function Pager(props: { page: number; total: number; onPage: (page: number) => void }) {
  const { t } = useTranslation()
  const first = props.total === 0 ? 0 : props.page * PAGE_SIZE + 1
  const last = Math.min(props.total, (props.page + 1) * PAGE_SIZE)
  return (
    <div className="pager">
      <span className="pager-count">
        {first}-{last} / {props.total}
      </span>
      <button type="button" aria-label={t('common.prev')} disabled={props.page === 0} onClick={() => props.onPage(props.page - 1)}>
        <ChevronLeft size={16} aria-hidden />
      </button>
      <button type="button" aria-label={t('common.next')} disabled={last >= props.total} onClick={() => props.onPage(props.page + 1)}>
        <ChevronRight size={16} aria-hidden />
      </button>
    </div>
  )
}

/**
 * The band above every list: breadcrumbs, search with facets, Filters and
 * Group By menus, and the pager.
 */
export function ControlPanel(props: {
  crumbs: Crumb[]
  search?: { value: string; onChange: (v: string) => void; placeholder: string }
  filters?: { options: Option[]; value: string | null; onChange: (key: string | null) => void }
  groupBy?: { options: Option[]; value: string | null; onChange: (key: string | null) => void }
  pager?: { page: number; total: number; onPage: (page: number) => void }
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const { search, filters, groupBy } = props
  const [draft, setDraft] = useState('')
  const activeFilter = filters?.options.find((o) => o.key === filters.value)
  const activeGroup = groupBy?.options.find((o) => o.key === groupBy.value)

  const menu = (m: NonNullable<typeof filters>, close: () => void) =>
    m.options.map((o) => (
      <button
        key={o.key}
        type="button"
        role="menuitemradio"
        aria-checked={m.value === o.key}
        onClick={() => {
          m.onChange(m.value === o.key ? null : o.key)
          close()
        }}
      >
        <Check size={14} aria-hidden className={m.value === o.key ? '' : 'invisible'} /> {o.label}
      </button>
    ))

  return (
    <div className="control-panel">
      <div className="cp-row">
        <Breadcrumbs items={props.crumbs} />
        {search && (
          <form
            className="searchbox"
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              search.onChange(draft.trim())
              setDraft('')
            }}
          >
            <Search size={15} aria-hidden />
            {activeFilter && (
              <span className="facet">
                <Filter size={12} aria-hidden /> {activeFilter.label}
                <button type="button" aria-label={t('common.remove')} onClick={() => filters!.onChange(null)}>
                  <X size={12} aria-hidden />
                </button>
              </span>
            )}
            {activeGroup && (
              <span className="facet group">
                <Layers size={12} aria-hidden /> {activeGroup.label}
                <button type="button" aria-label={t('common.remove')} onClick={() => groupBy!.onChange(null)}>
                  <X size={12} aria-hidden />
                </button>
              </span>
            )}
            {search.value && (
              <span className="facet text">
                {search.value}
                <button type="button" aria-label={t('common.remove')} onClick={() => search.onChange('')}>
                  <X size={12} aria-hidden />
                </button>
              </span>
            )}
            <input
              type="search"
              value={draft}
              placeholder={search.placeholder}
              aria-label={search.placeholder}
              onChange={(e) => setDraft(e.target.value)}
            />
          </form>
        )}
      </div>
      <div className="cp-row">
        <div className="cp-tools">
          {filters && (
            <Dropdown
              label={
                <>
                  <Filter size={14} aria-hidden /> {t('common.filters')}
                </>
              }
            >
              {(close) => menu(filters, close)}
            </Dropdown>
          )}
          {groupBy && (
            <Dropdown
              label={
                <>
                  <Layers size={14} aria-hidden /> {t('common.group_by')}
                </>
              }
            >
              {(close) => menu(groupBy, close)}
            </Dropdown>
          )}
          {props.children}
        </div>
        {props.pager && <Pager {...props.pager} />}
      </div>
    </div>
  )
}
