import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Flame, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import HabitForm from '../components/HabitForm'
import { ConfirmDialog, EmptyState, ErrorState, IconBadge, PageHeader, ProgressBar, Skeleton, cn } from '../components/ui'
import { useData, useQuery } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useToast } from '../context/ToastContext'
import { CATEGORIES } from '../data/meta'
import { WEEK_ORDER } from '../lib/dates'
import { api } from '../services/api'

export default function Habits() {
  const { t, weekday } = useI18n()
  const { toast } = useToast()
  const { refresh } = useData()
  const [params, setParams] = useSearchParams()
  const { data, error, loading } = useQuery(() => api.habits.list())
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(params.get('new') === '1')
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  const habits = data?.habits || []
  const shown = useMemo(
    () => habits.filter((h) => (cat === 'all' || h.category === cat) && h.name.toLowerCase().includes(q.trim().toLowerCase())),
    [habits, q, cat],
  )
  const usedCats = [...new Set(habits.map((h) => h.category))]

  const closeForm = () => {
    setCreating(false)
    setEditing(null)
    if (params.get('new')) setParams({}, { replace: true })
  }

  async function confirmDelete() {
    setBusy(true)
    try {
      await api.habits.remove(deleting.id)
      toast({ type: 'info', title: t('toast.habit_deleted'), text: deleting.name })
      setDeleting(null)
      refresh()
    } catch (e) {
      toast({ type: 'error', title: t('common.error_title'), text: e.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title={t('habits.title')}
        subtitle={t('habits.subtitle', { n: habits.length })}
        actions={
          <button className="btn-primary" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" />
            {t('habits.new')}
          </button>
        }
      />

      {habits.length > 0 && (
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="field pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('habits.search')} aria-label={t('habits.search')} />
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {['all', ...CATEGORIES.filter((c) => usedCats.includes(c))].map((c) => (
              <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c} className={cn('shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition', cat === c ? 'border-transparent bg-brand text-brand-ink' : 'border-line text-muted hover:bg-surface2')}>
                {c === 'all' ? t('common.all') : t(`cat.${c}`)}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && !data ? (
        <ErrorState error={error} onRetry={refresh} />
      ) : loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52" />
          ))}
        </div>
      ) : habits.length === 0 ? (
        <EmptyState icon="sparkles" title={t('dash.empty_title')} text={t('dash.empty_text')} action={<button className="btn-primary" onClick={() => setCreating(true)}>{t('habits.new')}</button>} />
      ) : shown.length === 0 ? (
        <EmptyState icon="target" title={t('habits.no_match')} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((h) => (
            <li key={h.id} className="card flex flex-col p-5 animate-rise">
              <div className="flex items-start gap-3">
                <IconBadge icon={h.icon} color={h.color} size="lg" />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-sans text-base font-bold">{h.name}</h3>
                  <p className="text-xs text-muted">
                    {t(`cat.${h.category}`)} · {t(`diff.${h.difficulty}`)}
                    {h.minutes ? ` · ${h.minutes} ${t('common.min')}` : ''}
                  </p>
                </div>
                <div className="flex gap-0.5">
                  <button className="btn-ghost !p-2" onClick={() => setEditing(h)} aria-label={`${t('common.edit')}: ${h.name}`}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button className="btn-ghost !p-2 hover:!text-danger" onClick={() => setDeleting(h)} aria-label={`${t('common.delete')}: ${h.name}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex gap-1" aria-label={t('form.days')}>
                {WEEK_ORDER.map((d) => (
                  <span key={d} className={cn('flex h-7 flex-1 items-center justify-center rounded-lg text-[11px] font-bold', h.schedule.includes(d) ? 'text-white' : 'bg-surface2 text-muted/60')} style={h.schedule.includes(d) ? { backgroundColor: h.color } : undefined}>
                    {weekday(d, 'narrow')}
                  </span>
                ))}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-surface2 py-2">
                  <p className="flex items-center justify-center gap-1 font-display text-lg font-semibold">
                    <Flame className="h-4 w-4 fill-accent text-accent" />
                    {h.currentStreak}
                  </p>
                  <p className="text-[11px] text-muted">{t('habits.streak')}</p>
                </div>
                <div className="rounded-xl bg-surface2 py-2">
                  <p className="font-display text-lg font-semibold">{h.longestStreak}</p>
                  <p className="text-[11px] text-muted">{t('habits.best')}</p>
                </div>
                <div className="rounded-xl bg-surface2 py-2">
                  <p className="font-display text-lg font-semibold">{h.totalCompletions}</p>
                  <p className="text-[11px] text-muted">{t('habits.total')}</p>
                </div>
              </div>

              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="text-muted">{t('habits.rate30')}</span>
                  <span className="font-bold">{h.rate30 ?? 0}%</span>
                </div>
                <ProgressBar value={h.rate30 ?? 0} color={h.color} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <HabitForm open={creating || !!editing} habit={editing} onClose={closeForm} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={confirmDelete} busy={busy} title={t('habits.delete_title')} text={t('habits.delete_text', { name: deleting?.name })} />
    </div>
  )
}
