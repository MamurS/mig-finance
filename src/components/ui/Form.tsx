import type { ReactNode } from 'react'

export function Tag({ kind, children }: { kind?: string; children: ReactNode }) {
  return <span className={`tag ${kind ? `tag-${kind}` : ''}`}>{children}</span>
}

export function DemoBadge() {
  return <span className="badge-demo">DEMO</span>
}

/** The stage strip across the top of a record: every stage, the current one highlighted. */
export function StatusBar({ stages, current }: { stages: { key: string; label: string }[]; current: string }) {
  return (
    <ol className="statusbar">
      {stages.map((s) => (
        <li key={s.key} className={s.key === current ? 'current' : undefined} aria-current={s.key === current ? 'step' : undefined}>
          {s.label}
        </li>
      ))}
    </ol>
  )
}

/** The white sheet a record is shown on. */
export function Sheet(props: { status?: ReactNode; title: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="form-view">
      {props.status && <div className="form-status">{props.status}</div>}
      <div className="sheet">
        <div className="sheet-title">
          <h2>{props.title}</h2>
          {props.subtitle}
        </div>
        {props.children}
      </div>
    </div>
  )
}

/** A two-column block of label / value pairs. */
export function FieldGroup({ children }: { children: ReactNode }) {
  return <dl className="fields">{children}</dl>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <dt>{label}</dt>
      <dd>{children ?? '—'}</dd>
    </div>
  )
}

/** A single-tab notebook heading over a block of related rows. */
export function Notebook({ tab, children }: { tab: string; children: ReactNode }) {
  return (
    <div className="notebook">
      <div className="tabs" role="tablist">
        <span className="tab active" role="tab" aria-selected>
          {tab}
        </span>
      </div>
      {children}
    </div>
  )
}
