import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Check, Languages, Moon, Sun } from 'lucide-react'
import { Logo } from '../components/Logo'
import { HabitIcon, ProgressRing, Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18nContext'
import { useTheme } from '../context/ThemeContext'
import { useToast } from '../context/ToastContext'

const FEATURES = [
  { icon: 'smile', key: 'mood' },
  { icon: 'sparkles', key: 'wrapped' },
  { icon: 'pencil', key: 'quick' },
  { icon: 'flame', key: 'streak' },
  { icon: 'lightbulb', key: 'insights' },
  { icon: 'zap', key: 'cmd' },
]

function PreviewCard() {
  const { t } = useI18n()
  const rows = [
    { name: t('landing.demo_h1'), icon: 'footprints', color: '#16a37a', done: true, streak: 12 },
    { name: t('landing.demo_h2'), icon: 'book', color: '#3b82f6', done: true, streak: 31 },
    { name: t('landing.demo_h3'), icon: 'brain', color: '#f59e0b', done: false, streak: 5 },
    { name: t('landing.demo_h4'), icon: 'droplet', color: '#14b8a6', done: false, streak: 34 },
  ]
  return (
    <div className="card relative w-full max-w-md p-5" aria-hidden="true">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('landing.demo_today')}</p>
          <p className="font-display text-2xl font-semibold">{t('landing.demo_title')}</p>
        </div>
        <ProgressRing value={50} size={72} stroke={8}>
          <span className="text-sm font-bold">2/4</span>
        </ProgressRing>
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.name} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ backgroundColor: `${r.color}22`, color: r.color }}>
              <HabitIcon name={r.icon} className="h-4 w-4" />
            </span>
            <span className="flex-1 text-sm font-semibold">{r.name}</span>
            <span className="text-xs font-semibold text-accent">🔥 {r.streak}</span>
            <span className={`flex h-6 w-6 items-center justify-center rounded-full border ${r.done ? 'border-transparent bg-brand text-brand-ink' : 'border-line'}`}>{r.done && <Check className="h-3.5 w-3.5" />}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-end gap-1.5 rounded-xl bg-surface2 p-3">
        {[3, 4, 2, 5, 4, 5, 4].map((v, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <div className="w-full rounded-md bg-brand/80" style={{ height: `${v * 9}px` }} />
            <span className="text-[10px] text-muted">{'MTWTFSS'[i]}</span>
          </div>
        ))}
      </div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="absolute -right-3 -top-4 rounded-2xl border border-line bg-surface px-3 py-2 text-xs font-bold shadow-pop sm:-right-6">
        <span className="text-brand">+42 XP</span> · 🔥 {t('landing.demo_badge')}
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="absolute -bottom-5 -left-3 max-w-[15rem] rounded-2xl border border-line bg-surface px-3 py-2 text-xs shadow-pop sm:-left-8">
        😄 {t('landing.demo_mood')}
      </motion.div>
    </div>
  )
}

export default function Landing() {
  const { t, lang, setLang } = useI18n()
  const { resolved, toggle } = useTheme()
  const { user, demo } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)

  async function tryDemo() {
    setBusy(true)
    try {
      await demo(lang)
      navigate('/app')
    } catch (e) {
      toast({ type: 'error', title: t('common.error_title'), text: e.message })
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen overflow-x-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <div className="flex items-center gap-1">
          <button onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')} className="btn-ghost !px-2.5 !py-2 text-xs font-bold uppercase" aria-label={t('cmd.switch_lang')}>
            <Languages className="h-4 w-4" />
            {lang}
          </button>
          <button onClick={toggle} className="btn-ghost !p-2.5" aria-label={t('cmd.toggle_theme')}>
            {resolved === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          {user ? (
            <Link to="/app" className="btn-primary ml-2">
              {t('landing.open_app')}
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn-ghost hidden sm:inline-flex">
                {t('auth.login')}
              </Link>
              <Link to="/register" className="btn-primary ml-2">
                {t('landing.cta_start')}
              </Link>
            </>
          )}
        </div>
      </header>

      <section className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-10 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
        <div className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-brand/15 blur-3xl" />
        <div className="relative">
          <span className="chip mb-5 !bg-brand/10 !text-brand">{t('landing.badge')}</span>
          <h1 className="text-5xl font-semibold leading-[1.05] sm:text-6xl">
            {t('landing.h1a')} <em className="not-italic text-brand">{t('landing.h1b')}</em>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">{t('landing.sub')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button className="btn-primary !px-6 !py-3.5 text-base" onClick={tryDemo} disabled={busy}>
              {busy ? <Spinner /> : null}
              {t('landing.cta_demo')}
              <ArrowRight className="h-4 w-4" />
            </button>
            <Link to="/register" className="btn-soft !px-6 !py-3.5 text-base">
              {t('landing.cta_start')}
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted">{t('landing.demo_note')}</p>
        </div>
        <div className="relative flex justify-center lg:justify-end">
          <PreviewCard />
        </div>
      </section>

      <section className="border-y border-line bg-surface/50 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="max-w-2xl text-3xl font-semibold sm:text-4xl">{t('landing.feat_title')}</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <motion.article key={f.key} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }} className="card p-6">
                <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <HabitIcon name={f.icon} className="h-5 w-5" />
                </span>
                <h3 className="text-xl font-semibold">{t(`landing.f_${f.key}_t`)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{t(`landing.f_${f.key}_d`)}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-3xl font-semibold sm:text-4xl">{t('landing.how_title')}</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <li key={n} className="relative rounded-2xl border border-line p-6">
              <span className="font-display text-5xl font-semibold text-brand/30">{n}</span>
              <h3 className="mt-2 text-xl font-semibold">{t(`landing.how${n}_t`)}</h3>
              <p className="mt-1 text-sm text-muted">{t(`landing.how${n}_d`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="rounded-3xl bg-brand px-8 py-14 text-center text-brand-ink">
          <h2 className="mx-auto max-w-xl text-3xl font-semibold sm:text-4xl">{t('landing.final_title')}</h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button onClick={tryDemo} disabled={busy} className="btn bg-surface text-ink hover:brightness-95 !px-6 !py-3.5 text-base">
              {t('landing.cta_demo')}
            </button>
            <Link to="/register" className="btn border border-brand-ink/40 text-brand-ink hover:bg-white/10 !px-6 !py-3.5 text-base">
              {t('landing.cta_start')}
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-line py-8 text-center text-sm text-muted">
        <p>{t('landing.footer')}</p>
      </footer>
    </div>
  )
}
