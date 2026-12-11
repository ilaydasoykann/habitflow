import { useEffect, useState } from 'react'
import { api } from '../services/api'
import { useData } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useToast } from '../context/ToastContext'
import { CATEGORIES, DIFFICULTIES, HABIT_COLORS, HABIT_ICON_KEYS, XP_BASE } from '../data/meta'
import { WEEK_ORDER } from '../lib/dates'
import { HabitIcon, Modal, Field, Spinner, Segmented, cn } from './ui'

const BLANK = { name: '', icon: 'sparkles', color: HABIT_COLORS[0], category: 'health', difficulty: 'medium', schedule: [0, 1, 2, 3, 4, 5, 6], minutes: '' }

/** Create / edit modal. Pass `habit` to edit, or `initial` to prefill a new one (e.g. from quick add). */
export default function HabitForm({ open, onClose, habit, initial }) {
  const { t, weekday } = useI18n()
  const { toast } = useToast()
  const { refresh } = useData()
  const [form, setForm] = useState(BLANK)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({})
    const src = habit || initial
    setForm(src ? { ...BLANK, ...src, minutes: src.minutes ?? '' } : BLANK)
  }, [open, habit, initial])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const toggleDay = (d) => set({ schedule: form.schedule.includes(d) ? form.schedule.filter((x) => x !== d) : [...form.schedule, d] })

  async function submit(e) {
    e.preventDefault()
    const errs = {}
    const name = form.name.trim()
    if (!name) errs.name = t('form.err_name')
    else if (name.length > 60) errs.name = t('form.err_name_long')
    if (!form.schedule.length) errs.schedule = t('form.err_days')
    const minutes = form.minutes === '' ? null : Number(form.minutes)
    if (minutes != null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 600)) errs.minutes = t('form.err_minutes')
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      const body = { name, icon: form.icon, color: form.color, category: form.category, difficulty: form.difficulty, schedule: [...form.schedule].sort(), minutes }
      if (habit) await api.habits.update(habit.id, body)
      else await api.habits.create(body)
      toast({ title: habit ? t('toast.habit_saved') : t('toast.habit_created'), text: name })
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
      title={habit ? t('form.edit_title') : t('form.new_title')}
      wide
      footer={
        <>
          <button type="button" className="btn-soft" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button form="habit-form" type="submit" className="btn-primary" disabled={busy}>
            {busy && <Spinner />}
            {habit ? t('common.save') : t('form.create')}
          </button>
        </>
      }
    >
      <form id="habit-form" onSubmit={submit} className="space-y-5" noValidate>
        <Field label={t('form.name')} error={errors.name} htmlFor="hf-name">
          <input id="hf-name" className="field" value={form.name} maxLength={80} placeholder={t('form.name_ph')} onChange={(e) => set({ name: e.target.value })} />
        </Field>

        <div>
          <span className="label">{t('form.icon')}</span>
          <div className="flex flex-wrap gap-2">
            {HABIT_ICON_KEYS.map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => set({ icon: k })}
                aria-label={k}
                aria-pressed={form.icon === k}
                className={cn('flex h-10 w-10 items-center justify-center rounded-xl border transition', form.icon === k ? 'border-transparent text-white' : 'border-line text-muted hover:bg-surface2')}
                style={form.icon === k ? { backgroundColor: form.color } : undefined}
              >
                <HabitIcon name={k} />
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="label">{t('form.color')}</span>
          <div className="flex flex-wrap gap-2">
            {HABIT_COLORS.map((c) => (
              <button type="button" key={c} onClick={() => set({ color: c })} aria-label={c} aria-pressed={form.color === c} className={cn('h-8 w-8 rounded-full ring-offset-2 ring-offset-surface transition', form.color === c && 'ring-2 ring-ink')} style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t('form.category')} htmlFor="hf-cat">
            <select id="hf-cat" className="field" value={form.category} onChange={(e) => set({ category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`cat.${c}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('form.minutes')} error={errors.minutes} hint={t('form.minutes_hint')} htmlFor="hf-min">
            <input id="hf-min" className="field" inputMode="numeric" value={form.minutes} placeholder="20" onChange={(e) => set({ minutes: e.target.value.replace(/\D/g, '') })} />
          </Field>
        </div>

        <div>
          <span className="label">{t('form.difficulty')}</span>
          <Segmented
            className="w-full [&>button]:flex-1"
            value={form.difficulty}
            onChange={(v) => set({ difficulty: v })}
            options={DIFFICULTIES.map((d) => ({ value: d, label: `${t(`diff.${d}`)} · ${XP_BASE[d]} XP` }))}
          />
        </div>

        <div>
          <span className="label">{t('form.days')}</span>
          <div className="flex flex-wrap gap-2">
            {WEEK_ORDER.map((d) => (
              <button
                type="button"
                key={d}
                onClick={() => toggleDay(d)}
                aria-pressed={form.schedule.includes(d)}
                className={cn('h-10 min-w-[3rem] rounded-xl border px-3 text-sm font-semibold transition', form.schedule.includes(d) ? 'border-transparent bg-brand text-brand-ink' : 'border-line text-muted hover:bg-surface2')}
              >
                {weekday(d, 'short')}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-3 text-xs">
            <button type="button" className="font-semibold text-brand" onClick={() => set({ schedule: [0, 1, 2, 3, 4, 5, 6] })}>
              {t('form.every_day')}
            </button>
            <button type="button" className="font-semibold text-brand" onClick={() => set({ schedule: [1, 2, 3, 4, 5] })}>
              {t('form.weekdays')}
            </button>
          </div>
          {errors.schedule && (
            <p className="mt-1.5 text-xs font-medium text-danger" role="alert">
              {errors.schedule}
            </p>
          )}
        </div>
      </form>
    </Modal>
  )
}
