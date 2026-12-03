import { CircleAlert, CircleCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Breadcrumbs } from '../components/ui/ControlPanel'
import { Loader } from '../components/ui/DataList'
import { Tag } from '../components/ui/Form'
import { fetchDashboard } from '../lib/dashboard'
import { amountFormatter, formatDate, localName, shortId } from '../lib/format'
import { useLoad } from '../lib/useLoad'

export function Dashboard() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const fmt = amountFormatter(lang)
  const state = useLoad('dashboard', fetchDashboard)

  return (
    <>
      <div className="control-panel">
        <div className="cp-row">
          <Breadcrumbs items={[{ label: t('nav.dashboard') }]} />
        </div>
      </div>
      <Loader state={state}>
        {(d) => (
          <div className="dashboard">
            <div className="cards">
              {d.ledgers.map((l) => (
                <section key={l.entity.code} className="card">
                  <header>
                    <h2>{localName(l.entity, lang)}</h2>
                    <span className="code">{l.entity.code}</span>
                  </header>
                  <p className="card-figure">
                    {fmt.format(l.turnover)} <small>UZS</small>
                  </p>
                  <p className="card-label">{t('dashboard.turnover')}</p>
                  <footer>
                    {l.accounts === 0 ? (
                      <Tag>{t('dashboard.no_postings')}</Tag>
                    ) : (
                      <Tag kind={l.balanced ? 'posted' : 'rejected'}>
                        {l.balanced ? <CircleCheck size={14} aria-hidden /> : <CircleAlert size={14} aria-hidden />}{' '}
                        {t(l.balanced ? 'trial_balance.balanced' : 'trial_balance.unbalanced')}
                      </Tag>
                    )}
                    <Link to="/reports/trial-balance">{t('nav.trial_balance')}</Link>
                  </footer>
                </section>
              ))}

              <section className="card">
                <header>
                  <h2>{t('nav.entries')}</h2>
                </header>
                <p className="card-figure">{d.entries}</p>
                <p className="card-label">{t('dashboard.stornos', { count: d.stornos })}</p>
                <footer>
                  <Link to="/entries">{t('nav.entries')}</Link>
                  <Link to="/items">{t('nav.items')}</Link>
                </footer>
              </section>

              <section className="card">
                <header>
                  <h2>{t('nav.events')}</h2>
                </header>
                <p className="card-figure">{d.events}</p>
                <p className="card-label">{t('dashboard.events_label')}</p>
                <footer>
                  <Link to="/events">{t('nav.events')}</Link>
                </footer>
              </section>

              <section className={`card ${d.exceptionsPending > 0 ? 'attention' : ''}`}>
                <header>
                  <h2>{t('nav.exceptions')}</h2>
                </header>
                <p className="card-figure">{d.exceptionsPending}</p>
                <p className="card-label">{t('dashboard.exceptions_label')}</p>
                <footer>
                  <Link to="/exceptions">{t('nav.exceptions')}</Link>
                </footer>
              </section>
            </div>

            <section className="card wide">
              <header>
                <h2>{t('dashboard.recent')}</h2>
              </header>
              {d.recent.length === 0 ? (
                <p className="card-label">{t('journal.empty')}</p>
              ) : (
                <table className="list">
                  <tbody>
                    {d.recent.map((e) => (
                      <tr key={e.id}>
                        <td className="nowrap">{formatDate(e.entry_date)}</td>
                        <td>
                          <Link to={`/entries/${e.id}`} className="code">
                            {shortId(e.id)}
                          </Link>
                        </td>
                        <td>
                          {e.is_storno && <Tag kind="rejected">{t('entries.kind_storno')}</Tag>}{' '}
                          {lang === 'ru' ? e.description_ru : e.description_en}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        )}
      </Loader>
    </>
  )
}
