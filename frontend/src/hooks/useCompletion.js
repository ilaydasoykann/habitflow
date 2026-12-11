import { useCallback, useState } from 'react'
import { api } from '../services/api'
import { useData } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useToast } from '../context/ToastContext'
import { confetti } from '../lib/confetti'

/**
 * Tick / untick a habit for a date and celebrate the reward the API returns.
 * toggle({ id, name }, date, { done, completesDay })
 */
export function useCompletion() {
  const { t } = useI18n()
  const { toast } = useToast()
  const { refresh } = useData()
  const [busy, setBusy] = useState(() => new Set())

  const toggle = useCallback(
    async (habit, date, { done, completesDay = false }) => {
      const key = `${habit.id}:${date}`
      setBusy((s) => new Set(s).add(key))
      try {
        if (done) {
          const r = await api.logs.undo(habit.id, date)
          toast({ type: 'info', title: t('toast.undone'), text: r.xpRemoved ? `−${r.xpRemoved} XP` : habit.name })
        } else {
          const r = await api.logs.complete(habit.id, date)
          if (!r.duplicate) {
            toast({
              type: 'reward',
              title: `+${r.xpGained} XP`,
              text: r.streak > 1 ? t('toast.streak', { n: r.streak, habit: habit.name }) : habit.name,
              icon: 'zap',
            })
            if (r.leveledUp) {
              toast({ type: 'reward', title: t('toast.level_up', { level: r.level }), icon: 'crown', duration: 5000 })
              confetti({ count: 200 })
            }
            for (const k of r.newAchievements) {
              toast({ type: 'reward', title: t('toast.badge'), text: t(`ach.${k}.name`), icon: 'trophy', duration: 5200 })
              confetti({ count: 110 })
            }
            if (completesDay) {
              toast({ type: 'success', title: t('toast.all_done'), text: t('toast.all_done_text') })
              confetti({ count: 180 })
            }
          }
        }
        refresh()
      } catch (e) {
        toast({ type: 'error', title: t('common.error_title'), text: e.message })
      } finally {
        setBusy((s) => {
          const n = new Set(s)
          n.delete(key)
          return n
        })
      }
    },
    [refresh, t, toast],
  )

  return { toggle, isBusy: (habitId, date) => busy.has(`${habitId}:${date}`) }
}
