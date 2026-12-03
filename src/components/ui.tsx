import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { PAGE_SIZE } from '../lib/format'
import type { Loaded } from '../lib/useLoad'

export function DemoBadge() {
  return <span className="badge-demo">DEMO</span>
}

/** Page shell: title, then loading / error / empty states, then the content. */
export function Screen<T>(props: {
  title: string
  hint?: string
  state: Loaded<T>
  isEmpty: (data: T) => boolean
  emptyText: string
  children: (data: T) => ReactNode
}) {
  const { t } = useTranslation()
  const { state } = props
  return (
    <section>
      <h1>{props.title}</h1>
      {props.hint && <p className="hint">{props.hint}</p>}
      {state.status === 'loading' && <p>{t('common.loading')}</p>}
      {state.status === 'error' && (
        <p role="alert" className="error">
          {t('common.error')}: {state.message}
        </p>
      )}
      {state.status === 'ready' && (props.isEmpty(state.data) ? <p>{props.emptyText}</p> : props.children(state.data))}
    </section>
  )
}

export function Pager(props: { page: number; total: number; onPage: (page: number) => void }) {
  const { t } = useTranslation()
  const pages = Math.max(1, Math.ceil(props.total / PAGE_SIZE))
  return (
    <div className="pager">
      <button type="button" disabled={props.page === 0} onClick={() => props.onPage(props.page - 1)}>
        {t('common.prev')}
      </button>
      <span>{t('common.page', { page: props.page + 1, pages })}</span>
      <button type="button" disabled={props.page + 1 >= pages} onClick={() => props.onPage(props.page + 1)}>
        {t('common.next')}
      </button>
    </div>
  )
}
