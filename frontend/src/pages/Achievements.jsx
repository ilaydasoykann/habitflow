import { Lock, Zap } from 'lucide-react'
import { ErrorState, HabitIcon, PageHeader, ProgressBar, Skeleton, cn } from '../components/ui'
import { useData, useQuery } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { XP_BASE } from '../data/meta'
import { api } from '../services/api'

export default function Achievements() {
  const { t, date } = useI18n()
  const { refresh } = useData()
  const ach = useQuery(() => api.achievements.list())
  const xp = useQuery(() => api.xp.history({ limit: 12 }))
  const overview = useQuery(() => api.analytics.overview())

  if (ach.error && !ach.data) return <ErrorState error={ach.error} onRetry={refresh} />
  const list = ach.data?.achievements || []
  const unlocked = list.filter((a) => a.unlocked).length
  const o = overview.data

  return (
    <div>
      <PageHeader title={t('ach.title')} subtitle={t('ach.subtitle', { done: unlocked, total: list.length || 6 })} />

      <section className="card mb-6 grid gap-5 p-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-accent/15 text-accent">
          <Zap className="h-10 w-10 fill-current" />
        </div>
        {o ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('common.level')}</p>
            <p className="font-display text-4xl font-semibold">
              {o.xp.level} <span className="text-lg text-muted">· {o.xp.total.toLocaleString()} XP</span>
            </p>
            <ProgressBar value={(100 * o.xp.into) / o.xp.needed} className="mt-3" color="rgb(var(--accent))" />
            <p className="mt-2 text-xs text-muted">{t('dash.to_next', { n: o.xp.needed - o.xp.into, level: o.xp.level + 1 })}</p>
          </div>
        ) : (
          <Skeleton className="h-20" />
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {!ach.data
          ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)
          : list.map((a) => (
              <article key={a.key} className={cn('card relative overflow-hidden p-5 transition', !a.unlocked && 'opacity-80')}>
                <div className="flex items-start gap-4">
                  <span className={cn('flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl', a.unlocked ? 'bg-accent text-white shadow-soft' : 'bg-surface2 text-muted')}>
                    {a.unlocked ? <HabitIcon name={a.icon} className="h-7 w-7" /> : <Lock className="h-6 w-6" />}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-sans text-base font-bold">{t(`ach.${a.key}.name`)}</h3>
                    <p className="mt-0.5 text-sm text-muted">{t(`ach.${a.key}.desc`)}</p>
                  </div>
                </div>
                <div className="mt-4">
                  {a.unlocked ? (
                    <p className="text-xs font-semibold text-brand">{t('ach.unlocked_on', { date: date(a.unlockedAt, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>
                  ) : (
                    <>
                      <div className="mb-1.5 flex justify-between text-xs text-muted">
                        <span>{t('ach.progress')}</span>
                        <span className="font-bold">
                          {a.progress}/{a.target}
                          {a.key === 'perfectionist' ? '%' : ''}
                        </span>
                      </div>
                      <ProgressBar value={(100 * a.progress) / a.target} />
                    </>
                  )}
                </div>
              </article>
            ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-4 text-xl font-semibold">{t('ach.how_title')}</h2>
          <ul className="space-y-2.5 text-sm">
            {['easy', 'medium', 'hard'].map((d) => (
              <li key={d} className="flex items-center justify-between rounded-xl bg-surface2 px-3.5 py-2.5">
                <span className="font-semibold">{t(`diff.${d}`)}</span>
                <span className="font-bold text-brand">{XP_BASE[d]} XP</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">{t('ach.how_bonus')}</p>
        </section>
        <section className="card p-5">
          <h2 className="mb-4 text-xl font-semibold">{t('ach.history')}</h2>
          {!xp.data ? (
            <Skeleton className="h-40" />
          ) : xp.data.items.length === 0 ? (
            <p className="text-sm text-muted">{t('ach.history_empty')}</p>
          ) : (
            <ul className="divide-y divide-line/70">
              {xp.data.items.map((x) => (
                <li key={x.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <HabitIcon name={x.icon} className="h-4 w-4 text-muted" />
                  <span className="min-w-0 flex-1 truncate font-medium">{x.habit}</span>
                  <span className="text-xs text-muted">{date(x.date)}</span>
                  <span className="w-14 text-right font-bold text-brand">+{x.amount}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
