import { ArrowLeft, Printer } from 'lucide-react'
import { Link } from 'react-router-dom'
import InsightList from '../components/InsightList'
import { ErrorState, Skeleton } from '../components/ui'
import { useData, useQuery } from '../context/DataContext'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18nContext'
import { WEEK_ORDER } from '../lib/dates'
import { api } from '../services/api'

/** Print-friendly monthly report. "Print / Save as PDF" uses the browser's own PDF export. */
export default function Report() {
  const { t, weekday, date } = useI18n()
  const { user } = useAuth()
  const { refresh } = useData()
  const month = useQuery(() => api.analytics.monthly())
  const habits = useQuery(() => api.habits.list())
  const ins = useQuery(() => api.analytics.insights())
  const ach = useQuery(() => api.achievements.list())

  if (month.error && !month.data) return <ErrorState error={month.error} onRetry={refresh} />
  const m = month.data
  const rows = habits.data?.habits || []
  const unlocked = (ach.data?.achievements || []).filter((a) => a.unlocked)

  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-6 flex items-center justify-between">
        <Link to="/app/analytics" className="btn-ghost">
          <ArrowLeft className="h-4 w-4" />
          {t('common.back')}
        </Link>
        <button className="btn-primary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          {t('report.print')}
        </button>
      </div>

      {!m ? (
        <Skeleton className="h-[40rem]" />
      ) : (
        <article className="space-y-6">
          <header className="border-b border-line pb-5">
            <p className="text-sm font-semibold uppercase tracking-widest text-brand">HabitFlow</p>
            <h1 className="mt-1 text-4xl font-semibold">{t('report.title')}</h1>
            <p className="mt-1 text-muted">
              {user?.name} · {date(m.from, { day: 'numeric', month: 'long' })} – {date(m.to, { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </header>

          <div className="grid grid-cols-3 gap-4">
            {[
              [t('analytics.rate'), `${m.summary.rate ?? 0}%`],
              [t('analytics.completions'), `${m.summary.done}/${m.summary.scheduled}`],
              [t('analytics.active_days'), `${m.summary.activeDays}/30`],
            ].map(([k, v]) => (
              <div key={k} className="card p-4 text-center">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{k}</p>
                <p className="font-display text-3xl font-semibold">{v}</p>
              </div>
            ))}
          </div>

          <section>
            <h2 className="mb-3 text-xl font-semibold">{t('report.habits')}</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase text-muted">
                  <th className="py-2">{t('nav.habits')}</th>
                  <th className="py-2 text-right">{t('analytics.rate')}</th>
                  <th className="py-2 text-right">{t('habits.streak')}</th>
                  <th className="py-2 text-right">{t('habits.best')}</th>
                  <th className="py-2 text-right">{t('habits.total')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((h) => (
                  <tr key={h.id} className="border-b border-line/60">
                    <td className="py-2 font-semibold">{h.name}</td>
                    <td className="py-2 text-right">{h.rate30 ?? 0}%</td>
                    <td className="py-2 text-right">{h.currentStreak}</td>
                    <td className="py-2 text-right">{h.longestStreak}</td>
                    <td className="py-2 text-right">{h.totalCompletions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold">{t('analytics.by_weekday')}</h2>
            <div className="grid grid-cols-7 gap-2 text-center">
              {WEEK_ORDER.map((n) => (
                <div key={n} className="rounded-xl bg-surface2 py-2">
                  <p className="text-xs text-muted">{weekday(n, 'short')}</p>
                  <p className="font-display text-lg font-semibold">{m.weekdays[n].rate ?? 0}%</p>
                </div>
              ))}
            </div>
          </section>

          {ins.data && (
            <section>
              <h2 className="mb-3 text-xl font-semibold">{t('analytics.insights')}</h2>
              <InsightList items={[...ins.data.insights, ...ins.data.recommendations]} dense />
            </section>
          )}

          {unlocked.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl font-semibold">{t('ach.title')}</h2>
              <p className="text-sm">{unlocked.map((a) => t(`ach.${a.key}.name`)).join(' · ')}</p>
            </section>
          )}
        </article>
      )}
    </div>
  )
}
