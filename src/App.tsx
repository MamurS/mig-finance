import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { LogOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { AccountsView } from './components/AccountsView'
import { EventsView } from './components/EventsView'
import { ExceptionsView } from './components/ExceptionsView'
import { JournalView } from './components/JournalView'
import { PostingRulesView } from './components/PostingRulesView'
import { SignIn } from './components/SignIn'
import { TrialBalanceView } from './components/TrialBalanceView'
import { supabase } from './lib/supabase'

const LOCALES = ['ru', 'en', 'uz'] as const

export default function App() {
  const { t, i18n } = useTranslation()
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
      <header className="topbar">
        <strong className="brand">{t('app.title')}</strong>
        <span className="badge-demo">{t('app.demo_badge')}</span>
        {session && (
          <nav>
            <NavLink to="/journal">{t('nav.journal')}</NavLink>
            <NavLink to="/events">{t('nav.events')}</NavLink>
            <NavLink to="/exceptions">{t('nav.exceptions')}</NavLink>
            <NavLink to="/trial-balance">{t('nav.trial_balance')}</NavLink>
            <NavLink to="/accounts">{t('nav.accounts')}</NavLink>
            <NavLink to="/posting-rules">{t('nav.posting_rules')}</NavLink>
          </nav>
        )}
        <span className="spacer" />
        <select
          aria-label={t('app.language')}
          value={i18n.language}
          onChange={(e) => i18n.changeLanguage(e.target.value)}
        >
          {LOCALES.map((l) => (
            <option key={l} value={l}>
              {l.toUpperCase()}
            </option>
          ))}
        </select>
        {session && (
          <button type="button" className="ghost" onClick={() => supabase.auth.signOut()}>
            <LogOut size={16} aria-hidden /> {t('auth.sign_out')}
          </button>
        )}
      </header>
      <main>
        {session === undefined ? null : session === null ? (
          <SignIn />
        ) : (
          <Routes>
            <Route path="/journal" element={<JournalView />} />
            <Route path="/events" element={<EventsView />} />
            <Route path="/exceptions" element={<ExceptionsView />} />
            <Route path="/trial-balance" element={<TrialBalanceView />} />
            <Route path="/accounts" element={<AccountsView />} />
            <Route path="/posting-rules" element={<PostingRulesView />} />
            <Route path="*" element={<Navigate to="/journal" replace />} />
          </Routes>
        )}
      </main>
    </>
  )
}
