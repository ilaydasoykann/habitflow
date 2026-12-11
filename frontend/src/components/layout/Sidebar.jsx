import { NavLink } from 'react-router-dom'
import { Zap } from 'lucide-react'
import { useQuery } from '../../context/DataContext'
import { useI18n } from '../../context/I18nContext'
import { api } from '../../services/api'
import { Logo } from '../Logo'
import { ProgressBar, cn } from '../ui'
import { NAV } from './navItems'

export default function Sidebar({ onNavigate }) {
  const { t } = useI18n()
  const { data } = useQuery(() => api.analytics.overview())
  return (
    <div className="flex h-full flex-col gap-6 p-5">
      <div className="px-2 pt-1">
        <Logo />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Main">
        {NAV.map(({ to, end, key, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) => cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition', isActive ? 'bg-brand text-brand-ink shadow-soft' : 'text-muted hover:bg-surface2 hover:text-ink')}
          >
            <Icon className="h-[18px] w-[18px]" />
            {t(key)}
          </NavLink>
        ))}
      </nav>
      {data && (
        <div className="rounded-2xl border border-line bg-surface2/60 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <Zap className="h-4 w-4 fill-accent text-accent" />
              {t('common.level')} {data.xp.level}
            </span>
            <span className="text-xs text-muted">
              {data.xp.into}/{data.xp.needed} XP
            </span>
          </div>
          <ProgressBar value={(100 * data.xp.into) / data.xp.needed} />
        </div>
      )}
    </div>
  )
}
