import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { CornerDownLeft, Languages, LogOut, Moon, Plus, Search, Wand2 } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useTheme } from '../context/ThemeContext'
import { useToast } from '../context/ToastContext'
import { quickCreate } from '../lib/quickCreate'
import { todayStr } from '../lib/dates'
import { useCompletion } from '../hooks/useCompletion'
import { HabitIcon, cn } from './ui'
import { NAV } from './layout/navItems'

/** Ctrl/⌘ + K: jump anywhere, tick a habit, or type a sentence to create one. */
export default function CommandPalette({ open, onClose }) {
  const { t, lang, setLang } = useI18n()
  const { toggle: toggleTheme } = useTheme()
  const { logout } = useAuth()
  const { toast } = useToast()
  const { refresh } = useData()
  const navigate = useNavigate()
  const { toggle } = useCompletion()
  const [query, setQuery] = useState('')
  const [habits, setHabits] = useState([])
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    setTimeout(() => inputRef.current?.focus(), 30)
    api.analytics.overview().then((o) => setHabits(o.habits.filter((h) => h.scheduledToday))).catch(() => {})
  }, [open])

  const commands = useMemo(() => {
    const go = (to) => () => navigate(to)
    const list = [
      ...NAV.map((n) => ({ id: n.to, group: t('cmd.go'), label: t(n.key), icon: n.icon, run: go(n.to) })),
      { id: 'new', group: t('cmd.actions'), label: t('cmd.new_habit'), icon: Plus, run: () => navigate('/app/habits?new=1') },
      { id: 'theme', group: t('cmd.actions'), label: t('cmd.toggle_theme'), icon: Moon, run: toggleTheme },
      { id: 'lang', group: t('cmd.actions'), label: t('cmd.switch_lang'), icon: Languages, run: () => setLang(lang === 'tr' ? 'en' : 'tr') },
      { id: 'logout', group: t('cmd.actions'), label: t('nav.logout'), icon: LogOut, run: () => { logout(); navigate('/') } },
      ...habits.map((h) => ({
        id: `h-${h.id}`,
        group: t('cmd.today'),
        label: `${h.doneToday ? t('cmd.undo') : t('cmd.complete')}: ${h.name}`,
        iconKey: h.icon,
        run: () => toggle(h, todayStr(), { done: h.doneToday }),
      })),
    ]
    const q = query.trim().toLowerCase()
    const filtered = q ? list.filter((c) => c.label.toLowerCase().includes(q)) : list
    if (q.length >= 3) {
      filtered.push({
        id: 'quick',
        group: t('cmd.quick'),
        label: t('cmd.quick_add', { text: query.trim() }),
        icon: Wand2,
        run: async () => {
          try {
            const h = await quickCreate(query.trim())
            toast({ title: t('toast.habit_created'), text: h.name })
            refresh()
          } catch (e) {
            toast({ type: 'error', title: t('common.error_title'), text: e.message })
          }
        },
      })
    }
    return filtered
  }, [habits, query, lang, t, navigate, toggleTheme, setLang, logout, toast, refresh, toggle])

  useEffect(() => setActive(0), [query])

  function onKey(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, commands.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const c = commands[active]
      if (c) {
        onClose()
        c.run()
      }
    } else if (e.key === 'Escape') onClose()
  }

  let lastGroup = null
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh]">
          <motion.div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('cmd.title')}
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-pop"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="h-5 w-5 text-muted" />
              <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey} placeholder={t('cmd.placeholder')} className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted" aria-label={t('cmd.title')} />
              <kbd className="hidden rounded-md border border-line px-1.5 py-0.5 text-[11px] text-muted sm:block">esc</kbd>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
              {commands.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">{t('cmd.none')}</li>}
              {commands.map((c, i) => {
                const header = c.group !== lastGroup ? c.group : null
                lastGroup = c.group
                const Icon = c.icon
                return (
                  <li key={c.id} role="option" aria-selected={i === active}>
                    {header && <p className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-muted">{header}</p>}
                    <button
                      onMouseEnter={() => setActive(i)}
                      onClick={() => {
                        onClose()
                        c.run()
                      }}
                      className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition', i === active ? 'bg-brand/10 text-ink' : 'text-muted')}
                    >
                      {Icon ? <Icon className="h-4 w-4" /> : <HabitIcon name={c.iconKey} className="h-4 w-4" />}
                      <span className="flex-1 truncate">{c.label}</span>
                      {i === active && <CornerDownLeft className="h-3.5 w-3.5" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
