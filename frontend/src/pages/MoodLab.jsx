import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import MoodCheckin from '../components/MoodCheckin'
import { EmptyState, ErrorState, HabitIcon, PageHeader, Skeleton } from '../components/ui'
import { useData, useQuery } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useChartColors } from '../context/ThemeContext'
import { MOOD_FACES } from '../data/meta'
import { shift, todayStr } from '../lib/dates'
import { api } from '../services/api'

function Diverging({ links }) {
  const { t } = useI18n()
  const max = Math.max(1, ...links.map((l) => Math.abs(l.moodDiff)))
  return (
    <ul className="space-y-4">
      {links.map((l) => {
        const w = (Math.abs(l.moodDiff) / max) * 50
        const pos = l.moodDiff >= 0
        return (
          <li key={l.habitId}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2 font-semibold">
                <span className="flex h-6 w-6 items-center justify-center rounded-md" style={{ backgroundColor: `${l.color}22`, color: l.color }}>
                  <HabitIcon name={l.icon} className="h-3.5 w-3.5" />
                </span>
                <span className="truncate">{l.habit}</span>
              </span>
              <span className={`shrink-0 font-bold ${pos ? 'text-brand' : 'text-accent'}`}>
                {pos ? '+' : ''}
                {l.moodDiff.toFixed(1)}
              </span>
            </div>
            <div className="relative h-3 rounded-full bg-surface2" role="img" aria-label={`${l.habit}: ${l.moodDiff}`}>
              <span className="absolute inset-y-0 left-1/2 w-px bg-line" />
              <span className={`absolute inset-y-0 rounded-full ${pos ? 'bg-brand' : 'bg-accent'}`} style={pos ? { left: '50%', width: `${w}%` } : { right: '50%', width: `${w}%` }} />
            </div>
            <p className="mt-1 text-xs text-muted">{t('mood.link_detail', { with: l.moodWith.toFixed(1), without: l.moodWithout.toFixed(1), n: l.nWith + l.nWithout })}</p>
          </li>
        )
      })}
    </ul>
  )
}

export default function MoodLab() {
  const { t, date } = useI18n()
  const { refresh } = useData()
  const colors = useChartColors()
  const today = todayStr()
  const moods = useQuery(() => api.moods.list({ from: shift(today, -29), to: today }))
  const links = useQuery(() => api.moods.links())

  if (moods.error && !moods.data) return <ErrorState error={moods.error} onRetry={refresh} />
  const entries = moods.data?.moods || []
  const todayEntry = entries.find((m) => m.date === today)
  const chart = entries.map((m) => ({ label: date(m.date), mood: m.mood, energy: m.energy }))
  const tick = { fill: colors.muted, fontSize: 12 }
  const avg = entries.length ? (entries.reduce((s, m) => s + m.mood, 0) / entries.length).toFixed(1) : null

  return (
    <div>
      <PageHeader title={t('mood.title')} subtitle={t('mood.subtitle')} />
      <div className="grid gap-5 lg:grid-cols-[1fr_1.5fr]">
        <section className="card h-fit p-5">
          <h2 className="mb-4 text-xl font-semibold">{t('mood.today')}</h2>
          <MoodCheckin date={today} existing={todayEntry} />
          {avg && (
            <p className="mt-4 rounded-xl bg-surface2 px-3 py-2.5 text-sm text-muted">
              {t('mood.avg', { avg })} {MOOD_FACES[Math.round(avg) - 1]}
            </p>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-xl font-semibold">{t('mood.timeline')}</h2>
          {!moods.data ? (
            <Skeleton className="h-60" />
          ) : entries.length < 2 ? (
            <EmptyState icon="smile" title={t('mood.empty_title')} text={t('mood.empty_text')} />
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chart} margin={{ left: -24, right: 8, top: 8 }}>
                  <CartesianGrid stroke={colors.line} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} />
                  <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={tick} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: colors.surface, border: `1px solid ${colors.line}`, borderRadius: 12, fontSize: 12 }} />
                  <Line type="monotone" dataKey="mood" name={t('mood.mood')} stroke={colors.brand} strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="energy" name={t('mood.energy')} stroke={colors.accent} strokeWidth={2} strokeDasharray="5 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-2 flex gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-5 bg-brand" />{t('mood.mood')}</span>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-5 border-t-2 border-dashed border-accent" />{t('mood.energy')}</span>
          </div>
        </section>

        <section className="card p-5 lg:col-span-2">
          <h2 className="text-xl font-semibold">{t('mood.links_title')}</h2>
          <p className="mb-5 mt-1 text-sm text-muted">{t('mood.links_sub')}</p>
          {!links.data ? (
            <Skeleton className="h-40" />
          ) : links.data.links.length === 0 ? (
            <EmptyState icon="brain" title={t('mood.need_data')} text={t('mood.need_data_text')} />
          ) : (
            <Diverging links={links.data.links} />
          )}
        </section>
      </div>
    </div>
  )
}
