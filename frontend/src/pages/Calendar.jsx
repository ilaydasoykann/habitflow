import { useMemo, useState } from 'react'
import { addMonths, endOfMonth, endOfWeek, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import { Check, ChevronLeft, ChevronRight, Lock } from 'lucide-react'
import { EmptyState, IconBadge, PageHeader, Segmented, Skeleton, Spinner, cn } from '../components/ui'
import { useQuery } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useCompletion } from '../hooks/useCompletion'
import { WEEK_ORDER, dateRange, fmt, isScheduled, shift, todayStr } from '../lib/dates'
import { api } from '../services/api'

const BACKFILL = 7

function useRange(view, cursor) {
  return useMemo(() => {
    const c = parseISO(cursor)
    if (view === 'week') {
      const from = fmt(startOfWeek(c, { weekStartsOn: 1 }))
      return { from, to: shift(from, 6) }
    }
    return { from: fmt(startOfWeek(startOfMonth(c), { weekStartsOn: 1 })), to: fmt(endOfWeek(endOfMonth(c), { weekStartsOn: 1 })) }
  }, [view, cursor])
}

export default function Calendar() {
  const { t, weekday, date: fmtDate } = useI18n()
  const today = todayStr()
  const [view, setView] = useState('month')
  const [cursor, setCursor] = useState(today)
  const [selected, setSelected] = useState(today)
  const { from, to } = useRange(view, cursor)
  const days = useMemo(() => dateRange(from, to), [from, to])

  const heat = useQuery(() => api.analytics.heatmap({ from, to }), [from, to])
  const habitsQ = useQuery(() => api.habits.list())
  const logsQ = useQuery(() => api.logs.list({ from, to }), [from, to])
  const { toggle, isBusy } = useCompletion()

  const habits = habitsQ.data?.habits || []
  const done = useMemo(() => new Set((logsQ.data?.logs || []).map((l) => `${l.habitId}:${l.date}`)), [logsQ.data])
  const stats = useMemo(() => new Map((heat.data?.days || []).map((d) => [d.date, d])), [heat.data])

  const editable = (h, ds) => ds <= today && ds >= shift(today, -BACKFILL) && ds >= h.startDate
  const move = (dir) => setCursor((c) => (view === 'month' ? fmt(addMonths(parseISO(c), dir)) : shift(c, 7 * dir)))
  const title = view === 'month' ? fmtDate(cursor, { month: 'long', year: 'numeric' }) : `${fmtDate(from)} – ${fmtDate(to, { day: 'numeric', month: 'short', year: 'numeric' })}`

  const selectedHabits = habits.filter((h) => isScheduled(h, selected))
  const loading = (habitsQ.loading && !habitsQ.data) || (heat.loading && !heat.data)

  const check = (h, ds) => {
    const isDone = done.has(`${h.id}:${ds}`)
    const can = editable(h, ds)
    const busy = isBusy(h.id, ds)
    return (
      <button
        disabled={!can || busy}
        onClick={() => toggle(h, ds, { done: isDone })}
        aria-pressed={isDone}
        aria-label={`${h.name} ${fmtDate(ds)}`}
        className={cn('flex h-8 w-8 items-center justify-center rounded-full border-2 transition', isDone ? 'border-transparent text-white' : can ? 'border-line hover:border-brand' : 'border-line/50 opacity-50')}
        style={isDone ? { backgroundColor: h.color } : undefined}
      >
        {busy ? <Spinner className="h-3.5 w-3.5 text-muted" /> : isDone ? <Check className="h-4 w-4" strokeWidth={3} /> : !can && ds <= today ? <Lock className="h-3 w-3 text-muted" /> : null}
      </button>
    )
  }

  return (
    <div>
      <PageHeader
        title={t('cal.title')}
        subtitle={t('cal.subtitle')}
        actions={
          <Segmented
            value={view}
            onChange={setView}
            label={t('cal.view')}
            options={[
              { value: 'month', label: t('cal.month') },
              { value: 'week', label: t('cal.week') },
            ]}
          />
        }
      />

      <div className="mb-4 flex items-center gap-2">
        <button className="btn-soft !p-2.5" onClick={() => move(-1)} aria-label={t('common.prev')}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button className="btn-soft !p-2.5" onClick={() => move(1)} aria-label={t('common.next')}>
          <ChevronRight className="h-4 w-4" />
        </button>
        <h2 className="ml-2 flex-1 font-display text-2xl font-semibold capitalize">{title}</h2>
        <button className="btn-soft" onClick={() => { setCursor(today); setSelected(today) }}>
          {t('cal.today')}
        </button>
      </div>

      {loading ? (
        <Skeleton className="h-96" />
      ) : habits.length === 0 ? (
        <EmptyState icon="calendar" title={t('cal.empty')} text={t('dash.empty_text')} />
      ) : view === 'month' ? (
        <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="card p-3 sm:p-4">
            <div className="mb-2 grid grid-cols-7 text-center text-xs font-semibold uppercase text-muted">
              {WEEK_ORDER.map((d) => (
                <span key={d}>{weekday(d, 'short')}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {days.map((ds) => {
                const s = stats.get(ds)
                const inMonth = ds.slice(0, 7) === cursor.slice(0, 7)
                const future = ds > today
                const alpha = !s || s.rate == null || future ? 0 : s.rate === 0 ? 0 : 0.15 + (s.rate / 100) * 0.7
                return (
                  <button
                    key={ds}
                    onClick={() => setSelected(ds)}
                    aria-pressed={selected === ds}
                    aria-label={`${fmtDate(ds, { day: 'numeric', month: 'long' })}${s && !future ? `: ${s.done}/${s.scheduled}` : ''}`}
                    className={cn('relative flex aspect-square flex-col items-center justify-center rounded-xl border text-sm font-semibold transition', selected === ds ? 'border-ink' : 'border-transparent hover:border-line', !inMonth && 'opacity-40', future && 'text-muted')}
                    style={{ backgroundColor: alpha ? `rgb(var(--brand) / ${alpha})` : 'rgb(var(--surface2))', color: alpha > 0.55 ? 'rgb(var(--brand-ink))' : undefined }}
                  >
                    <span className={cn(ds === today && 'flex h-6 w-6 items-center justify-center rounded-full bg-ink text-bg')}>{Number(ds.slice(8))}</span>
                    {s && !future && s.scheduled > 0 && <span className="mt-0.5 text-[10px] font-medium opacity-80">{s.done}/{s.scheduled}</span>}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-display text-xl font-semibold capitalize">{fmtDate(selected, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
            {selectedHabits.length === 0 ? (
              <p className="mt-4 text-sm text-muted">{t('cal.nothing')}</p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {selectedHabits.map((h) => (
                  <li key={h.id} className="flex items-center gap-3">
                    <IconBadge icon={h.icon} color={h.color} size="sm" />
                    <span className="flex-1 truncate text-sm font-semibold">{h.name}</span>
                    {check(h, selected)}
                  </li>
                ))}
              </ul>
            )}
            {selected < shift(today, -BACKFILL) && <p className="mt-4 text-xs text-muted">{t('cal.locked', { n: BACKFILL })}</p>}
            {selected > today && <p className="mt-4 text-xs text-muted">{t('cal.future')}</p>}
          </div>
        </div>
      ) : (
        <div className="card overflow-x-auto p-3 sm:p-5">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr>
                <th className="w-1/3 pb-3 text-left text-xs font-semibold uppercase text-muted">{t('nav.habits')}</th>
                {days.map((ds) => (
                  <th key={ds} className="pb-3 text-center">
                    <span className="block text-xs font-semibold uppercase text-muted">{weekday(parseISO(ds).getDay(), 'short')}</span>
                    <span className={cn('mx-auto mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold', ds === today && 'bg-ink text-bg')}>{Number(ds.slice(8))}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {habits.map((h) => (
                <tr key={h.id} className="border-t border-line/70">
                  <td className="py-2.5 pr-2">
                    <span className="flex items-center gap-2.5">
                      <IconBadge icon={h.icon} color={h.color} size="sm" />
                      <span className="truncate font-semibold">{h.name}</span>
                    </span>
                  </td>
                  {days.map((ds) => (
                    <td key={ds} className="py-2.5 text-center">
                      {isScheduled(h, ds) ? (
                        <span className="inline-flex">
                          {check(h, ds)}
                        </span>
                      ) : (
                        <span className="text-muted/40">–</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
