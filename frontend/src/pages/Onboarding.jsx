import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { HabitIcon, IconBadge, ProgressBar, Spinner, cn } from '../components/ui'
import { Logo } from '../components/Logo'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18nContext'
import { useToast } from '../context/ToastContext'
import { PACKS } from '../data/meta'
import { api } from '../services/api'

export default function Onboarding() {
  const { t, lang, weekday } = useI18n()
  const { user, updateProfile } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [pack, setPack] = useState(null)
  const [picked, setPicked] = useState(new Set())
  const [busy, setBusy] = useState(false)

  const current = PACKS.find((p) => p.id === pack)

  function choosePack(id) {
    setPack(id)
    setPicked(new Set(PACKS.find((p) => p.id === id).habits.map((_, i) => i)))
  }

  async function finish(skip = false) {
    setBusy(true)
    try {
      if (!skip && current) {
        for (const i of [...picked].sort()) {
          const h = current.habits[i]
          await api.habits.create({ ...h, name: h.name[lang] || h.name.en })
        }
      }
      await updateProfile({ prefs: { onboarded: true, lang } })
      navigate('/app')
    } catch (e) {
      toast({ type: 'error', title: t('common.error_title'), text: e.message })
      setBusy(false)
    }
  }

  const steps = [t('onb.step1'), t('onb.step2'), t('onb.step3')]
  const next = () => setStep((s) => s + 1)

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-5 py-6">
      <div className="flex items-center justify-between">
        <Logo />
        <button className="text-sm font-semibold text-muted hover:text-ink" onClick={() => finish(true)} disabled={busy}>
          {t('onb.skip')}
        </button>
      </div>
      <div className="mt-8">
        <ProgressBar value={((step + 1) / steps.length) * 100} />
        <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted">
          {step + 1} / {steps.length} · {steps[step]}
        </p>
      </div>

      <div className="flex flex-1 flex-col py-8">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.2 }} className="flex flex-1 flex-col">
            {step === 0 && (
              <div className="flex flex-1 flex-col justify-center">
                <h1 className="text-4xl font-semibold sm:text-5xl">{t('onb.welcome', { name: user?.name?.split(' ')[0] })}</h1>
                <p className="mt-4 text-lg text-muted">{t('onb.welcome_sub')}</p>
                <ul className="mt-8 space-y-3">
                  {['onb.p1', 'onb.p2', 'onb.p3'].map((k) => (
                    <li key={k} className="flex items-center gap-3 text-sm">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand/15 text-brand">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      {t(k)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {step === 1 && (
              <div>
                <h1 className="text-3xl font-semibold sm:text-4xl">{t('onb.pack_title')}</h1>
                <p className="mb-6 mt-2 text-muted">{t('onb.pack_sub')}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {PACKS.map((p) => (
                    <button key={p.id} onClick={() => choosePack(p.id)} aria-pressed={pack === p.id} className={cn('card flex items-start gap-4 p-5 text-left transition hover:border-brand/50', pack === p.id && 'border-brand ring-2 ring-brand/30')}>
                      <IconBadge icon={p.icon} color="#16a37a" size="lg" />
                      <span>
                        <span className="block font-display text-lg font-semibold">{t(`pack.${p.id}`)}</span>
                        <span className="mt-0.5 block text-sm text-muted">{t(`pack.${p.id}_d`)}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h1 className="text-3xl font-semibold sm:text-4xl">{t('onb.pick_title')}</h1>
                <p className="mb-6 mt-2 text-muted">{current ? t('onb.pick_sub') : t('onb.none_picked')}</p>
                {current && (
                  <ul className="space-y-2.5">
                    {current.habits.map((h, i) => {
                      const on = picked.has(i)
                      return (
                        <li key={i}>
                          <button
                            onClick={() => setPicked((s) => { const n = new Set(s); on ? n.delete(i) : n.add(i); return n })}
                            aria-pressed={on}
                            className={cn('card flex w-full items-center gap-3 p-3.5 text-left transition', on ? 'border-brand/60' : 'opacity-60')}
                          >
                            <IconBadge icon={h.icon} color={h.color} />
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold">{h.name[lang] || h.name.en}</span>
                              <span className="block truncate text-xs text-muted">
                                {h.schedule.length === 7 ? t('form.every_day') : h.schedule.map((d) => weekday(d, 'short')).join(', ')} · {t(`diff.${h.difficulty}`)}
                              </span>
                            </span>
                            <span className={cn('flex h-6 w-6 items-center justify-center rounded-full border', on ? 'border-transparent bg-brand text-brand-ink' : 'border-line')}>{on && <Check className="h-3.5 w-3.5" />}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {!current && <HabitIcon name="sparkles" className="mx-auto mt-10 h-12 w-12 text-brand/40" />}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line pt-5">
        <button className="btn-ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0 || busy}>
          <ArrowLeft className="h-4 w-4" />
          {t('common.back')}
        </button>
        {step < 2 ? (
          <button className="btn-primary" onClick={next} disabled={step === 1 && !pack}>
            {t('common.next')}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button className="btn-primary" onClick={() => finish(false)} disabled={busy}>
            {busy && <Spinner />}
            {current && picked.size ? t('onb.finish', { n: picked.size }) : t('onb.finish_empty')}
          </button>
        )}
      </div>
    </div>
  )
}
