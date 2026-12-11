import { useEffect, useState } from 'react'
import { Zap } from 'lucide-react'
import { api } from '../services/api'
import { useData } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useToast } from '../context/ToastContext'
import { MOOD_FACES } from '../data/meta'
import { confetti } from '../lib/confetti'
import { Spinner, cn } from './ui'

/** Daily mood + energy check-in. This is the data behind Mood Lab. */
export default function MoodCheckin({ date, existing, compact = false }) {
  const { t } = useI18n()
  const { toast } = useToast()
  const { refresh } = useData()
  const [mood, setMood] = useState(existing?.mood ?? 0)
  const [energy, setEnergy] = useState(existing?.energy ?? 0)
  const [note, setNote] = useState(existing?.note ?? '')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setMood(existing?.mood ?? 0)
    setEnergy(existing?.energy ?? 0)
    setNote(existing?.note ?? '')
  }, [existing?.mood, existing?.energy, existing?.note, date])

  async function save() {
    if (!mood || !energy) return toast({ type: 'info', title: t('mood.pick_both') })
    setBusy(true)
    try {
      const r = await api.moods.save(date, { mood, energy, note })
      toast({ title: t('mood.saved'), text: MOOD_FACES[mood - 1] })
      for (const k of r.newAchievements) {
        toast({ type: 'reward', title: t('toast.badge'), text: t(`ach.${k}.name`), icon: 'trophy', duration: 5200 })
        confetti({ count: 110 })
      }
      refresh()
    } catch (e) {
      toast({ type: 'error', title: t('common.error_title'), text: e.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="label">{t('mood.how_feel')}</p>
        <div className="flex gap-2">
          {MOOD_FACES.map((face, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setMood(i + 1)}
              aria-pressed={mood === i + 1}
              aria-label={`${t('mood.mood')} ${i + 1}`}
              className={cn('flex h-11 flex-1 items-center justify-center rounded-xl border text-2xl transition', mood === i + 1 ? 'scale-105 border-brand bg-brand/10' : 'border-line opacity-70 hover:opacity-100')}
            >
              {face}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="label">{t('mood.energy')}</p>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setEnergy(n)}
              aria-pressed={energy === n}
              aria-label={`${t('mood.energy')} ${n}`}
              className={cn('flex h-9 flex-1 items-center justify-center rounded-xl border transition', n <= energy ? 'border-accent bg-accent/15 text-accent' : 'border-line text-muted hover:bg-surface2')}
            >
              <Zap className={cn('h-4 w-4', n <= energy && 'fill-current')} />
            </button>
          ))}
        </div>
      </div>
      {!compact && <input className="field" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('mood.note_ph')} aria-label={t('mood.note')} />}
      <button className="btn-primary w-full" onClick={save} disabled={busy}>
        {busy && <Spinner />}
        {existing ? t('mood.update') : t('mood.save')}
      </button>
    </div>
  )
}
