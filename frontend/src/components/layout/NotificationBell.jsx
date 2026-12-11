import { useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { useQuery } from '../../context/DataContext'
import { useI18n } from '../../context/I18nContext'
import { api } from '../../services/api'
import { HabitIcon, cn } from '../ui'

const ICON = { streak_risk: 'flame', goal_close: 'target', goal_reached: 'trophy', achievement: 'crown' }
const readSeen = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem('hf_seen_notifs') || '[]'))
  } catch {
    return new Set()
  }
}

export default function NotificationBell() {
  const { t, date } = useI18n()
  const { data } = useQuery(() => api.notifications.list())
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(readSeen)
  const ref = useRef(null)
  const items = data?.notifications || []
  const unread = items.filter((n) => !seen.has(n.id)).length

  useEffect(() => {
    if (!open) return
    const on = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', on)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', on)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  function toggle() {
    const next = !open
    setOpen(next)
    if (!next && items.length) {
      const all = new Set([...seen, ...items.map((n) => n.id)])
      setSeen(all)
      try {
        localStorage.setItem('hf_seen_notifs', JSON.stringify([...all]))
      } catch {
        /* ignore */
      }
    }
  }

  const text = (n) => t(`notif.${n.type}`, { ...n.params, badge: n.params.key ? t(`ach.${n.params.key}.name`) : '' })

  return (
    <div className="relative" ref={ref}>
      <button onClick={toggle} className="btn-ghost relative !p-2.5" aria-label={t('notif.title')} aria-expanded={open}>
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-4 top-[4.5rem] z-50 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[22rem] animate-pop overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
          <div className="border-b border-line px-4 py-3 text-sm font-semibold">{t('notif.title')}</div>
          <ul className="max-h-80 overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">{t('notif.empty')}</li>}
            {items.map((n) => (
              <li key={n.id} className={cn('flex gap-3 border-b border-line/60 px-4 py-3 last:border-0', !seen.has(n.id) && 'bg-brand/5')}>
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface2 text-brand">
                  <HabitIcon name={ICON[n.type] || 'sparkles'} className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm leading-snug">{text(n)}</p>
                  <p className="mt-0.5 text-xs text-muted">{date(n.date)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
