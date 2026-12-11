import { useEffect, useState } from 'react'
import { Pencil, Plus, Trash2, Trophy } from 'lucide-react'
import { ConfirmDialog, EmptyState, ErrorState, Field, Modal, PageHeader, ProgressBar, Segmented, Skeleton, Spinner } from '../components/ui'
import { useData, useQuery } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useToast } from '../context/ToastContext'
import { api } from '../services/api'

function GoalForm({ open, onClose, goal, habits }) {
  const { t } = useI18n()
  const { toast } = useToast()
  const { refresh } = useData()
  const blank = { title: '', type: 'completions', habitId: '', target: '10', deadline: '' }
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({})
    setForm(goal ? { title: goal.title, type: goal.type, habitId: goal.habitId || '', target: String(goal.target), deadline: goal.deadline || '' } : blank)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, goal])

  async function submit(e) {
    e.preventDefault()
    const errs = {}
    if (form.title.trim().length < 2) errs.title = t('goals.err_title')
    const target = Number(form.target)
    if (!Number.isInteger(target) || target < 1) errs.target = t('goals.err_target')
    if (form.type === 'streak' && !form.habitId) errs.habitId = t('goals.err_habit')
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      const body = { title: form.title.trim(), type: form.type, habitId: form.habitId || null, target, deadline: form.deadline || null }
      if (goal) await api.goals.update(goal.id, body)
      else await api.goals.create(body)
      toast({ title: t('goals.saved'), text: body.title })
      refresh()
      onClose()
    } catch (err) {
      if (err.fields) setErrors(err.fields)
      toast({ type: 'error', title: t('common.error_title'), text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? t('goals.edit') : t('goals.new')}
      footer={
        <>
          <button className="btn-soft" onClick={onClose} type="button">
            {t('common.cancel')}
          </button>
          <button form="goal-form" className="btn-primary" disabled={busy}>
            {busy && <Spinner />}
            {t('common.save')}
          </button>
        </>
      }
    >
      <form id="goal-form" onSubmit={submit} className="space-y-4" noValidate>
        <Field label={t('goals.name')} error={errors.title} htmlFor="g-title">
          <input id="g-title" className="field" value={form.title} maxLength={80} placeholder={t('goals.name_ph')} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <div>
          <span className="label">{t('goals.type')}</span>
          <Segmented
            className="w-full [&>button]:flex-1"
            value={form.type}
            onChange={(v) => setForm({ ...form, type: v })}
            options={[
              { value: 'completions', label: t('goals.type_completions') },
              { value: 'streak', label: t('goals.type_streak') },
            ]}
          />
          <p className="mt-1.5 text-xs text-muted">{form.type === 'streak' ? t('goals.type_streak_d') : t('goals.type_completions_d')}</p>
        </div>
        <Field label={t('goals.habit')} error={errors.habitId} htmlFor="g-habit">
          <select id="g-habit" className="field" value={form.habitId} onChange={(e) => setForm({ ...form, habitId: e.target.value })}>
            {form.type !== 'streak' && <option value="">{t('goals.all_habits')}</option>}
            {form.type === 'streak' && <option value="">{t('goals.pick_habit')}</option>}
            {habits.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t('goals.target')} error={errors.target} htmlFor="g-target">
            <input id="g-target" className="field" inputMode="numeric" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value.replace(/\D/g, '') })} />
          </Field>
          <Field label={t('goals.deadline')} error={errors.deadline} htmlFor="g-deadline">
            <input id="g-deadline" className="field" type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
          </Field>
        </div>
      </form>
    </Modal>
  )
}

export default function Goals() {
  const { t, date } = useI18n()
  const { toast } = useToast()
  const { refresh } = useData()
  const goalsQ = useQuery(() => api.goals.list())
  const habitsQ = useQuery(() => api.habits.list())
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const goals = goalsQ.data?.goals || []
  const habits = habitsQ.data?.habits || []

  async function confirmDelete() {
    setBusy(true)
    try {
      await api.goals.remove(deleting.id)
      toast({ type: 'info', title: t('goals.deleted'), text: deleting.title })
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
        title={t('goals.title')}
        subtitle={t('goals.subtitle')}
        actions={
          <button className="btn-primary" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" />
            {t('goals.new')}
          </button>
        }
      />
      {goalsQ.error && !goalsQ.data ? (
        <ErrorState error={goalsQ.error} onRetry={refresh} />
      ) : goalsQ.loading && !goalsQ.data ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      ) : goals.length === 0 ? (
        <EmptyState icon="target" title={t('goals.empty_title')} text={t('goals.empty_text')} action={<button className="btn-primary" onClick={() => setCreating(true)}>{t('goals.new')}</button>} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {goals.map((g) => (
            <li key={g.id} className="card p-5 animate-rise">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="font-sans text-base font-bold">{g.title}</h3>
                  <p className="mt-0.5 text-xs text-muted">
                    {g.type === 'streak' ? t('goals.type_streak') : t('goals.type_completions')}
                    {g.habitName ? ` · ${g.habitName}` : ` · ${t('goals.all_habits')}`}
                  </p>
                </div>
                {g.reached && (
                  <span className="chip !bg-accent/15 !text-accent">
                    <Trophy className="h-3.5 w-3.5" />
                    {t('goals.reached')}
                  </span>
                )}
                <button className="btn-ghost !p-2" onClick={() => setEditing(g)} aria-label={`${t('common.edit')}: ${g.title}`}>
                  <Pencil className="h-4 w-4" />
                </button>
                <button className="btn-ghost !p-2 hover:!text-danger" onClick={() => setDeleting(g)} aria-label={`${t('common.delete')}: ${g.title}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-5 flex items-end justify-between">
                <p className="font-display text-3xl font-semibold">
                  {g.current}
                  <span className="text-lg text-muted"> / {g.target}</span>
                </p>
                <span className="text-sm font-bold text-brand">{g.percent}%</span>
              </div>
              <ProgressBar value={g.percent} className="mt-2" color={g.reached ? 'rgb(var(--accent))' : undefined} />
              {g.deadline && (
                <p className="mt-3 text-xs text-muted">
                  {g.daysLeft != null && g.daysLeft >= 0 ? t('goals.days_left', { n: g.daysLeft }) : g.reached ? '' : t('goals.overdue')}
                  {' · '}
                  {date(g.deadline, { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <GoalForm open={creating || !!editing} goal={editing} habits={habits} onClose={() => { setCreating(false); setEditing(null) }} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={confirmDelete} busy={busy} title={t('goals.delete_title')} text={t('goals.delete_text', { name: deleting?.title })} />
    </div>
  )
}
