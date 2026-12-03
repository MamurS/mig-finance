import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { LayoutGrid, LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { SignIn } from './components/SignIn'
import { Dropdown } from './components/ui/Dropdown'
import { supabase } from './lib/supabase'
import { AccountsList } from './views/AccountsList'
import { Dashboard } from './views/Dashboard'
import { EntriesList } from './views/EntriesList'
import { EntryForm } from './views/EntryForm'
import { EventForm } from './views/EventForm'
import { EventsList } from './views/EventsList'
import { ExceptionsList } from './views/ExceptionsList'
import { ItemsList } from './views/ItemsList'
import { PostingRulesList } from './views/PostingRulesList'
import { TrialBalance } from './views/TrialBalance'

const LOCALES = ['ru', 'en', 'uz'] as const

// Top menu: each section opens a menu of its screens.
const MENU = [
  { key: 'accounting', items: [['entries', '/entries'], ['items', '/items']] },
  { key: 'operations', items: [['events', '/events'], ['exceptions', '/exceptions']] },
  { key: 'reporting', items: [['trial_balance', '/reports/trial-balance']] },
  { key: 'configuration', items: [['accounts', '/config/accounts'], ['posting_rules', '/config/posting-rules']] },
] as const

function Navbar({ session }: { session: Session | null }) {
  const { t, i18n } = useTranslation()
  const { pathname } = useLocation()
  return (
    <header className="navbar">
      <Link to="/" className="brand">
        <LayoutGrid size={18} aria-hidden /> {t('app.title')}
      </Link>
      {session && (
        <nav aria-label={t('app.title')}>
          <NavLink to="/" end>
            {t('nav.dashboard')}
          </NavLink>
          {MENU.map((section) => (
            <Dropdown
              key={section.key}
              className={section.items.some(([, to]) => pathname.startsWith(to)) ? 'active' : ''}
              label={t(`nav.${section.key}`)}
            >
              {(close) =>
                section.items.map(([key, to]) => (
                  <NavLink key={to} to={to} role="menuitem" onClick={close}>
                    {t(`nav.${key}`)}
                  </NavLink>
                ))
              }
            </Dropdown>
          ))}
        </nav>
      )}
      <span className="spacer" />
      <span className="badge-demo">{t('app.demo_badge')}</span>
      <select aria-label={t('app.language')} value={i18n.language} onChange={(e) => i18n.changeLanguage(e.target.value)}>
        {LOCALES.map((l) => (
          <option key={l} value={l}>
            {l.toUpperCase()}
          </option>
        ))}
      </select>
      {session && (
        <Dropdown className="user" align="right" label={session.user.email ?? ''}>
          {() => (
            <button type="button" role="menuitem" onClick={() => supabase.auth.signOut()}>
              <LogOut size={14} aria-hidden /> {t('auth.sign_out')}
            </button>
          )}
        </Dropdown>
      )}
    </header>
  )
}

export default function App() {
  const { i18n } = useTranslation()
  // undefined = still checking, null = signed out
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    document.documentElement.lang = i18n.language
  }, [i18n.language])

  return (
    <>
      <Navbar session={session ?? null} />
      <main>
        {session === undefined ? null : session === null ? (
          <SignIn />
        ) : (
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/entries" element={<EntriesList />} />
            <Route path="/entries/:id" element={<EntryForm />} />
            <Route path="/items" element={<ItemsList />} />
            <Route path="/events" element={<EventsList />} />
            <Route path="/events/:id" element={<EventForm />} />
            <Route path="/exceptions" element={<ExceptionsList />} />
            <Route path="/reports/trial-balance" element={<TrialBalance />} />
            <Route path="/config/accounts" element={<AccountsList />} />
            <Route path="/config/posting-rules" element={<PostingRulesList />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
    </>
  )
}
