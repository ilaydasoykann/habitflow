import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Languages, Menu, Moon, Search, Sun, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useI18n } from '../../context/I18nContext'
import { useTheme } from '../../context/ThemeContext'
import { api, isMock } from '../../services/api'
import CommandPalette from '../CommandPalette'
import { Logo } from '../Logo'
import { cn } from '../ui'
import NotificationBell from './NotificationBell'
import Sidebar from './Sidebar'
import { MOBILE_TABS, NAV } from './navItems'

export default function AppLayout() {
  const { t, lang, setLang } = useI18n()
  const { resolved, toggle } = useTheme()
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [drawer, setDrawer] = useState(false)
  const [palette, setPalette] = useState(false)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => setDrawer(false), [pathname])

  const changeLang = () => {
    const next = lang === 'tr' ? 'en' : 'tr'
    setLang(next)
    api.auth.updateMe({ prefs: { lang: next } }).catch(() => {})
  }

  const tabs = NAV.filter((n) => MOBILE_TABS.includes(n.to))

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[272px_1fr]">
      <aside className="no-print sticky top-0 hidden h-screen border-r border-line bg-surface/60 backdrop-blur lg:block">
        <Sidebar />
      </aside>

      <div className="min-w-0">
        <header className="no-print sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-bg/85 px-4 py-2.5 backdrop-blur sm:px-6 lg:px-10">
          <button className="btn-ghost !p-2.5 lg:hidden" onClick={() => setDrawer(true)} aria-label={t('nav.menu')}>
            <Menu className="h-5 w-5" />
          </button>
          <Logo className="lg:hidden [&_span:last-child]:hidden sm:[&_span:last-child]:inline" />
          <button onClick={() => setPalette(true)} className="ml-auto hidden max-w-xs flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-muted transition hover:border-brand/40 sm:ml-0 sm:flex">
            <Search className="h-4 w-4" />
            <span className="flex-1 text-left">{t('cmd.search_hint')}</span>
            <kbd className="rounded-md border border-line px-1.5 text-[11px]">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-1">
            <button onClick={() => setPalette(true)} className="btn-ghost !p-2.5 sm:hidden" aria-label={t('cmd.title')}>
              <Search className="h-5 w-5" />
            </button>
            <NotificationBell />
            <button onClick={changeLang} className="btn-ghost !px-2.5 !py-2 text-xs font-bold uppercase" aria-label={t('cmd.switch_lang')}>
              <Languages className="h-4 w-4" />
              {lang}
            </button>
            <button onClick={toggle} className="btn-ghost !p-2.5" aria-label={t('cmd.toggle_theme')}>
              {resolved === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <NavLink to="/app/settings" className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-ink" aria-label={t('nav.settings')}>
              {user?.name?.[0]?.toUpperCase()}
            </NavLink>
          </div>
        </header>

        {isMock && user?.isDemo && (
          <div className="no-print border-b border-accent/30 bg-accent/10 px-4 py-1.5 text-center text-xs font-medium text-accent">{t('demo.banner')}</div>
        )}

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-14">
          <div key={pathname} className="animate-rise">
            <Outlet />
          </div>
        </main>
      </div>

      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Tabs">
        <ul className="grid grid-cols-5">
          {tabs.map(({ to, end, key, icon: Icon }) => (
            <li key={to}>
              <NavLink to={to} end={end} className={({ isActive }) => cn('flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold', isActive ? 'text-brand' : 'text-muted')}>
                <Icon className="h-5 w-5" />
                {t(key)}
              </NavLink>
            </li>
          ))}
          <li>
            <button onClick={() => setDrawer(true)} className="flex w-full flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold text-muted">
              <Menu className="h-5 w-5" />
              {t('nav.more')}
            </button>
          </li>
        </ul>
      </nav>

      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-surface shadow-pop" initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'spring', damping: 30, stiffness: 320 }}>
              <button onClick={() => setDrawer(false)} className="btn-ghost absolute right-3 top-4 !p-2" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
              <Sidebar onNavigate={() => setDrawer(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </div>
  )
}
