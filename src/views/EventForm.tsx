import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { Breadcrumbs } from '../components/ui/ControlPanel'
import { Loader } from '../components/ui/DataList'
import { DemoBadge, Field, FieldGroup, Notebook, Sheet, StatusBar, Tag } from '../components/ui/Form'
import { eventOutcome, fetchEvent } from '../lib/events'
import { amountFormatter, formatDate, formatDateTime, localName, shortId } from '../lib/format'
import { useLoad } from '../lib/useLoad'

export function EventForm() {
  const { id = '' } = useParams()
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const fmt = amountFormatter(lang)
  const state = useLoad(`event:${id}`, () => fetchEvent(id))

  return (
    <Loader state={state}>
      {(e) => {
        const outcome = eventOutcome(e)
        const stages = [
          { key: 'unprocessed', label: t('events.status_received') },
          // An event ends either posted or in the exceptions queue; show the branch it took.
          outcome === 'exception'
            ? { key: 'exception', label: t('events.outcomes.exception') }
            : { key: 'posted', label: t('events.outcomes.posted') },
        ]
        return (
          <>
            <div className="control-panel">
              <div className="cp-row">
                <Breadcrumbs items={[{ label: t('nav.events'), to: '/events' }, { label: e.external_id }]} />
              </div>
            </div>
            <Sheet
              status={<StatusBar stages={stages} current={outcome} />}
              title={
                <>
                  {e.external_id} {e.is_demo && <DemoBadge />}
                </>
              }
              subtitle={
                <p className="sheet-sub">
                  <span className="code">{e.event_type}</span> · {e.source_system}
                </p>
              }
            >
              <FieldGroup>
                <Field label={t('events.event_date')}>{formatDate(e.event_date)}</Field>
                <Field label={t('entries.entity')}>{localName(e.entities, lang)}</Field>
                <Field label={t('events.product')}>{e.products && `${e.products.code} · ${localName(e.products, lang)}`}</Field>
                <Field label={t('events.counterparty')}>{e.counterparties && localName(e.counterparties, lang)}</Field>
                <Field label={t('items.contract')}>{e.contract_ref}</Field>
                <Field label={t('events.amount')}>
                  {fmt.format(Number(e.amount))} {e.currency}
                </Field>
                <Field label={t('events.rate')}>{Number(e.exchange_rate)}</Field>
                <Field label={t('events.amount_uzs')}>{fmt.format(Number(e.amount_uzs))}</Field>
                <Field label={t('events.processed')}>{e.processed_at && formatDateTime(e.processed_at)}</Field>
              </FieldGroup>

              {e.journal_entries.length > 0 && (
                <Notebook tab={t('nav.entries')}>
                  <div className="list-wrap">
                    <table className="list">
                      <tbody>
                        {e.journal_entries.map((j) => (
                          <tr key={j.id}>
                            <td className="nowrap">{formatDate(j.entry_date)}</td>
                            <td>
                              <Link to={`/entries/${j.id}`} className="code">
                                {shortId(j.id)}
                              </Link>
                            </td>
                            <td>
                              {j.is_storno && <Tag kind="rejected">{t('entries.kind_storno')}</Tag>}{' '}
                              {lang === 'ru' ? j.description_ru : j.description_en}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Notebook>
              )}

              {e.exceptions_queue.length > 0 && (
                <Notebook tab={t('nav.exceptions')}>
                  <div className="list-wrap">
                    <table className="list">
                      <tbody>
                        {e.exceptions_queue.map((x) => (
                          <tr key={x.id}>
                            <td className="nowrap">{formatDateTime(x.created_at)}</td>
                            <td>{x.reason}</td>
                            <td>
                              <Tag kind={x.status}>{t(`exceptions.statuses.${x.status}`)}</Tag>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Notebook>
              )}

              <Notebook tab={t('events.payload_tab')}>
                <pre className="payload">{JSON.stringify(e.payload, null, 2)}</pre>
              </Notebook>
            </Sheet>
          </>
        )
      }}
    </Loader>
  )
}
