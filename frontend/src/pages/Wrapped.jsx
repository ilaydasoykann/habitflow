import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Copy } from 'lucide-react'
import { EmptyState, ErrorState, HabitIcon, PageHeader, Skeleton } from '../components/ui'
import { useData, useQuery } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useToast } from '../context/ToastContext'
import { api } from '../services/api'

function CountUp({ to, suffix = '' }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    let raf
    const t0 = performance.now()
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / 900)
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to])
  return (
    <>
      {n}
      {suffix}
    </>
  )
}

const BG = [
  'linear-gradient(160deg,#0f5f47,#16a37a)',
  'linear-gradient(160deg,#1e3a8a,#3b82f6)',
  'linear-gradient(160deg,#7c2d12,#f59e0b)',
  'linear-gradient(160deg,#4c1d95,#8b5cf6)',
  'linear-gradient(160deg,#9d174d,#ec4899)',
  'linear-gradient(160deg,#0f766e,#34d399)',
  'linear-gradient(160deg,#111827,#16a37a)',
]

export default function Wrapped() {
  const { t, weekday, date } = useI18n()
  const { toast } = useToast()
  const { refresh } = useData()
  const { data, error } = useQuery(() => api.wrapped.weekly())
  const [i, setI] = useState(0)

  const cards = (() => {
    if (!data) return []
    const list = []
    list.push({ key: 'intro', body: (
      <>
        <p className="text-sm font-semibold uppercase tracking-widest opacity-80">{date(data.from)} – {date(data.to)}</p>
        <h2 className="mt-4 font-display text-5xl font-semibold leading-tight">{t('wrapped.intro')}</h2>
        <p className="mt-4 opacity-80">{t('wrapped.intro_sub')}</p>
      </>
    ) })
    list.push({ key: 'total', body: (
      <>
        <p className="opacity-80">{t('wrapped.total_pre')}</p>
        <p className="my-2 font-display text-8xl font-semibold"><CountUp to={data.completions} /></p>
        <p className="text-xl font-semibold">{t('wrapped.total_post')}</p>
        <p className="mt-6 opacity-80">{t('wrapped.rate', { rate: data.rate ?? 0 })}</p>
      </>
    ) })
    if (data.topHabit) list.push({ key: 'top', body: (
      <>
        <p className="opacity-80">{t('wrapped.top_pre')}</p>
        <span className="my-5 flex h-24 w-24 items-center justify-center rounded-3xl bg-white/20"><HabitIcon name={data.topHabit.icon} className="h-12 w-12" /></span>
        <p className="font-display text-4xl font-semibold leading-tight">{data.topHabit.name}</p>
        <p className="mt-3 opacity-80">{t('wrapped.top_post', { n: data.topHabit.count })}</p>
      </>
    ) })
    if (data.bestDay) {
      const max = Math.max(1, ...data.days.map((d) => d.done))
      list.push({ key: 'day', body: (
        <>
          <p className="opacity-80">{t('wrapped.day_pre')}</p>
          <p className="my-2 font-display text-6xl font-semibold capitalize">{weekday(data.bestDay.weekday, 'long')}</p>
          <p className="opacity-80">{t('wrapped.day_post', { n: data.bestDay.done })}</p>
          <div className="mt-8 flex h-28 w-full items-end gap-2">
            {data.days.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
                <motion.div initial={{ height: 0 }} animate={{ height: `${(d.done / max) * 88 + 4}px` }} transition={{ delay: 0.15, duration: 0.6 }} className={`w-full rounded-lg ${d.date === data.bestDay.date ? 'bg-white' : 'bg-white/35'}`} />
                <span className="text-[10px] font-semibold opacity-80">{weekday(new Date(d.date + 'T00:00').getDay(), 'narrow')}</span>
              </div>
            ))}
          </div>
        </>
      ) })
    }
    if (data.streak) list.push({ key: 'streak', body: (
      <>
        <p className="opacity-80">{t('wrapped.streak_pre')}</p>
        <p className="my-2 font-display text-8xl font-semibold">🔥 <CountUp to={data.streak.days} /></p>
        <p className="text-xl font-semibold">{t('wrapped.streak_post', { habit: data.streak.habit })}</p>
        <p className="mt-6 opacity-80">{t('wrapped.xp', { xp: data.xpGained, level: data.level })}</p>
      </>
    ) })
    if (data.avgMood != null) list.push({ key: 'mood', body: (
      <>
        <p className="opacity-80">{t('wrapped.mood_pre')}</p>
        <p className="my-3 text-8xl">{['😞', '😕', '😐', '🙂', '😄'][Math.round(data.avgMood) - 1]}</p>
        <p className="font-display text-4xl font-semibold">{data.avgMood.toFixed(1)} / 5</p>
        {data.moodLink && <p className="mt-6 max-w-xs text-sm leading-relaxed opacity-90">{t('wrapped.mood_link', { habit: data.moodLink.habit, diff: data.moodLink.diff.toFixed(1) })}</p>}
      </>
    ) })
    list.push({ key: 'end', body: (
      <>
        <h2 className="font-display text-5xl font-semibold leading-tight">{t('wrapped.end')}</h2>
        <p className="mt-4 opacity-80">{t('wrapped.end_sub')}</p>
        {data.newAchievements.length > 0 && <p className="mt-4 rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold">🏆 {data.newAchievements.map((k) => t(`ach.${k}.name`)).join(' · ')}</p>}
      </>
    ) })
    return list
  })()

  const go = useCallback((d) => setI((x) => Math.max(0, Math.min(cards.length - 1, x + d))), [cards.length])
  useEffect(() => {
    const on = (e) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [go])

  async function copy() {
    const text = t('wrapped.share_text', { n: data.completions, rate: data.rate ?? 0, xp: data.xpGained })
    try {
      await navigator.clipboard.writeText(text)
      toast({ title: t('wrapped.copied') })
    } catch {
      toast({ type: 'info', title: text })
    }
  }

  if (error && !data) return <ErrorState error={error} onRetry={refresh} />
  return (
    <div>
      <PageHeader title={t('wrapped.title')} subtitle={t('wrapped.subtitle')} />
      {!data ? (
        <Skeleton className="mx-auto h-[34rem] max-w-md" />
      ) : data.completions === 0 ? (
        <EmptyState icon="sparkles" title={t('wrapped.empty_title')} text={t('wrapped.empty_text')} />
      ) : (
        <div className="mx-auto max-w-md">
          <div className="mb-3 flex gap-1.5" aria-hidden="true">
            {cards.map((c, n) => (
              <span key={c.key} className="h-1 flex-1 overflow-hidden rounded-full bg-line">
                <span className="block h-full bg-brand transition-all duration-300" style={{ width: n <= i ? '100%' : '0%' }} />
              </span>
            ))}
          </div>
          <div className="relative h-[34rem] max-h-[72vh] overflow-hidden rounded-3xl text-white shadow-pop" style={{ background: BG[i % BG.length] }}>
            <AnimatePresence mode="wait">
              <motion.div key={cards[i].key} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }} className="flex h-full flex-col items-start justify-center p-8">
                {cards[i].body}
              </motion.div>
            </AnimatePresence>
            <button className="absolute inset-y-0 left-0 w-1/3" onClick={() => go(-1)} aria-label={t('common.prev')} />
            <button className="absolute inset-y-0 right-0 w-1/3" onClick={() => go(1)} aria-label={t('common.next')} />
          </div>
          <div className="mt-4 flex items-center justify-between">
            <button className="btn-soft !p-2.5" onClick={() => go(-1)} disabled={i === 0} aria-label={t('common.prev')}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            {i === cards.length - 1 ? (
              <button className="btn-primary" onClick={copy}>
                <Copy className="h-4 w-4" />
                {t('wrapped.copy')}
              </button>
            ) : (
              <span className="text-xs text-muted">{t('wrapped.hint')}</span>
            )}
            <button className="btn-soft !p-2.5" onClick={() => go(1)} disabled={i === cards.length - 1} aria-label={t('common.next')}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
