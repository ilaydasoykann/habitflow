import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Flame, Plus, SlidersHorizontal, Sparkles, TrendingDown, TrendingUp, Wand2, Zap } from 'lucide-react'
import HabitForm from '../components/HabitForm'
import InsightList from '../components/InsightList'
import MoodCheckin from '../components/MoodCheckin'
import { EmptyState, ErrorState, IconBadge, ProgressBar, ProgressRing, Skeleton, Spinner, cn } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useData, useQuery } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useToast } from '../context/ToastContext'
import { useCompletion } from '../hooks/useCompletion'
import { quickCreate } from '../lib/quickCreate'
import { quickParse } from '../lib/quickParse'
import { api } from '../services/api'

function QuickAdd({ onCustomize }) {
  const { t, weekday } = useI18n()
  const { toast } = useToast()
  const { refresh } = useData()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const parsed = quickParse(text)

  async function submit(e) {
    e.preventDefault()
    if (!parsed.name) return
    setBusy(true)
    try {
      const h = await quickCreate(text)
      toast({ title: t('toast.habit_created'), text: h.name })
      setText('')
      refresh()
    } catch (err) {
      toast({ type: 'error', title: t('common.error_title'), text: err.message })
    } finally {
      setBusy(false)
    }
  }

  const chips = []
  if (parsed.name) {
    chips.push(
      parsed.schedule
        ? parsed.schedule.length === 7
          ? t('form.every_day')
          : parsed.schedule.map((d) => weekday(d, 'short')).join(' ')
        : t('form.every_day'),
    )
    if (parsed.minutes) chips.push(`${parsed.minutes} ${t('common.min')}`)
    chips.push(t(`diff.${parsed.difficulty}`))
    chips.push(t(`cat.${parsed.category}`))
  }

  return (
    <form onSubmit={submit} className="card p-4">
      <label htmlFor="quick-add" className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Wand2 className="h-4 w-4 text-brand" />
        {t('quick.title')}
      </label>
      <div className="flex gap-2">
        <input id="quick-add" className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('quick.placeholder')} maxLength={120} />
        <button type="button" className="btn-soft !px-3" onClick={() => onCustomize(parsed)} aria-label={t('quick.customize')} title={t('quick.customize')} disabled={!parsed.name}>
          <SlidersHorizontal className="h-4 w-4" />
        </button>
        <button className="btn-primary" disabled={!parsed.name || busy}>
          {busy ? <Spinner /> : <Plus className="h-4 w-4" />}
          <span className="hidden sm:inline">{t('common.add')}</span>
        </button>
      </div>
      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 animate-pop">
          <span className="text-xs font-semibold text-muted">{parsed.name} →</span>
          {chips.map((c, i) => (
            <span key={i} className="chip !bg-brand/10 !text-brand">
              {c}
            </span>
          ))}
        </div>
      )}
    </form>
  )
}

function HabitRow({ h, onToggle, busy }) {
  const { t } = useI18n()
  return (
    <li className={cn('group flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition', h.doneToday && 'bg-surface2/60')}>
      <button
        onClick={onToggle}
        disabled={busy}
        aria-pressed={h.doneToday}
        aria-label={`${h.doneToday ? t('cmd.undo') : t('cmd.complete')}: ${h.name}`}
        className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90', h.doneToday ? 'border-transparent text-white' : 'border-line hover:border-brand')}
        style={h.doneToday ? { backgroundColor: h.color } : undefined}
      >
        {busy ? <Spinner className="h-4 w-4 text-muted" /> : h.doneToday && <Check className="h-5 w-5" strokeWidth={3} />}
      </button>
      <IconBadge icon={h.icon} color={h.color} />
      <div className="min-w-0 flex-1">
        <p className={cn('truncate font-semibold', h.doneToday && 'text-muted line-through decoration-1')}>{h.name}</p>
        <p className="truncate text-xs text-muted">
          {h.minutes ? `${h.minutes} ${t('common.min')} · ` : ''}
          {t(`diff.${h.difficulty}`)}
        </p>
      </div>
      {h.currentStreak > 0 && (
        <span className="flex items-center gap-1 text-sm font-bold text-accent" title={t('habits.streak')}>
          <Flame className={cn('h-4 w-4 fill-current', h.doneToday && 'animate-flicker')} />
          {h.currentStreak}
        </span>
      )}
      <span className={cn('hidden w-16 text-right text-xs font-bold sm:block', h.doneToday ? 'text-muted' : 'text-brand')}>
        {h.doneToday ? '✓' : `+${h.xpIfDone} XP`}
      </span>
    </li>
  )
}

export default function Dashboard() {
  const { t, date } = useI18n()
  const { user } = useAuth()
  const { data, error, loading } = useQuery(() => api.analytics.overview())
  const { refresh } = useData()
  const { toggle, isBusy } = useCompletion()
  const [form, setForm] = useState({ open: false, initial: null })

  const hour = new Date().getHours()
  const greet = hour < 12 ? 'dash.morning' : hour < 18 ? 'dash.afternoon' : 'dash.evening'

  if (error && !data) return <ErrorState error={error} onRetry={refresh} />
  if (loading && !data)
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    )

  const todays = data.habits.filter((h) => h.scheduledToday)
  const allDone = data.today.scheduled > 0 && data.today.done === data.today.scheduled
  const delta = data.week.rate != null && data.week.previousRate != null ? data.week.rate - data.week.previousRate : null

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-muted">{date(data.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="text-3xl font-semibold sm:text-4xl">{t(greet, { name: user?.name?.split(' ')[0] })}</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card flex items-center gap-4 p-4">
          <ProgressRing value={data.today.rate ?? 0} size={72} stroke={8}>
            <span className="text-sm font-bold">{data.today.rate ?? 0}%</span>
          </ProgressRing>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('dash.today')}</p>
            <p className="font-display text-2xl font-semibold">
              {data.today.done}/{data.today.scheduled}
            </p>
          </div>
        </div>
        <div className="card p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            <Zap className="h-3.5 w-3.5 fill-accent text-accent" />
            {t('common.level')} {data.xp.level}
          </p>
          <p className="mt-1 font-display text-2xl font-semibold">{data.xp.total.toLocaleString()} XP</p>
          <ProgressBar value={(100 * data.xp.into) / data.xp.needed} className="mt-3" />
          <p className="mt-1.5 text-xs text-muted">{t('dash.to_next', { n: data.xp.needed - data.xp.into, level: data.xp.level + 1 })}</p>
        </div>
        <div className="card p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
            <Flame className="h-3.5 w-3.5 fill-accent text-accent" />
            {t('dash.best_streak')}
          </p>
          <p className="mt-1 font-display text-2xl font-semibold">{data.bestStreak ? data.bestStreak.streak : 0}</p>
          <p className="mt-2 truncate text-xs text-muted">{data.bestStreak ? data.bestStreak.habit : t('dash.no_streak')}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('dash.this_week')}</p>
          <p className="mt-1 font-display text-2xl font-semibold">{data.week.rate ?? 0}%</p>
          {delta != null && (
            <p className={cn('mt-2 flex items-center gap-1 text-xs font-semibold', delta >= 0 ? 'text-brand' : 'text-accent')}>
              {delta >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
              {t('dash.vs_last', { delta: `${delta >= 0 ? '+' : ''}${delta}` })}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <QuickAdd onCustomize={(p) => setForm({ open: true, initial: { name: p.name, icon: p.icon, category: p.category, difficulty: p.difficulty, schedule: p.schedule || [0, 1, 2, 3, 4, 5, 6], minutes: p.minutes } })} />

          {allDone && (
            <div className="flex items-center gap-4 rounded-2xl bg-brand p-5 text-brand-ink animate-pop">
              <Sparkles className="h-8 w-8" />
              <div>
                <p className="font-display text-xl font-semibold">{t('dash.all_done')}</p>
                <p className="text-sm text-brand-ink/80">{t('dash.all_done_sub')}</p>
              </div>
            </div>
          )}

          <section aria-labelledby="today-h">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="today-h" className="text-xl font-semibold">
                {t('dash.todays_habits')}
              </h2>
              <button className="btn-ghost !py-1.5" onClick={() => setForm({ open: true, initial: null })}>
                <Plus className="h-4 w-4" />
                {t('habits.new')}
              </button>
            </div>
            {data.habits.length === 0 ? (
              <EmptyState icon="sparkles" title={t('dash.empty_title')} text={t('dash.empty_text')} action={<button className="btn-primary" onClick={() => setForm({ open: true, initial: null })}>{t('habits.new')}</button>} />
            ) : todays.length === 0 ? (
              <EmptyState icon="leaf" title={t('dash.rest_title')} text={t('dash.rest_text')} />
            ) : (
              <ul className="space-y-2.5">
                {todays.map((h) => (
                  <HabitRow key={h.id} h={h} busy={isBusy(h.id, data.date)} onToggle={() => toggle(h, data.date, { done: h.doneToday, completesDay: !h.doneToday && data.today.done + 1 === data.today.scheduled })} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="card p-5" aria-labelledby="mood-h">
            <h2 id="mood-h" className="mb-4 text-xl font-semibold">
              {t('mood.card_title')}
            </h2>
            <MoodCheckin date={data.date} existing={data.mood} compact />
          </section>
          <section className="card p-5" aria-labelledby="ins-h">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="ins-h" className="text-xl font-semibold">
                {t('dash.insights')}
              </h2>
              <Link to="/app/analytics" className="text-sm font-semibold text-brand">
                {t('common.see_all')}
              </Link>
            </div>
            <InsightList items={data.insights} dense />
          </section>
        </div>
      </div>

      <HabitForm open={form.open} initial={form.initial} onClose={() => setForm({ open: false, initial: null })} />
    </div>
  )
}
