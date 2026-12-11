import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Moon, Sun } from 'lucide-react'
import { Logo } from '../components/Logo'
import { Field, Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../context/I18nContext'
import { useTheme } from '../context/ThemeContext'
import { useToast } from '../context/ToastContext'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function Shell({ title, subtitle, children, footer }) {
  const { t, lang, setLang } = useI18n()
  const { resolved, toggle } = useTheme()
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand p-12 text-brand-ink lg:flex">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-black/10 blur-2xl" />
        <Link to="/" className="relative inline-flex items-center gap-2.5 font-display text-xl font-semibold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">〜</span> HabitFlow
        </Link>
        <div className="relative">
          <p className="font-display text-4xl font-semibold leading-tight">{t('auth.quote')}</p>
          <p className="mt-4 max-w-md text-brand-ink/80">{t('auth.quote_sub')}</p>
        </div>
        <p className="relative text-sm text-brand-ink/70">{t('landing.footer')}</p>
      </div>
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/" className="lg:invisible">
            <Logo />
          </Link>
          <div className="flex gap-1">
            <button onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')} className="btn-ghost !px-2.5 !py-2 text-xs font-bold uppercase">
              {lang}
            </button>
            <button onClick={toggle} className="btn-ghost !p-2.5" aria-label={t('cmd.toggle_theme')}>
              {resolved === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10 animate-rise">
          <h1 className="text-4xl font-semibold">{title}</h1>
          <p className="mb-7 mt-2 text-sm text-muted">{subtitle}</p>
          {children}
          <div className="mt-6 text-center text-sm text-muted">{footer}</div>
        </div>
      </div>
    </div>
  )
}

function PasswordInput({ id, value, onChange, autoComplete }) {
  const { t } = useI18n()
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input id={id} className="field pr-11" type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink" aria-label={show ? t('auth.hide_pw') : t('auth.show_pw')}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  )
}

function DemoButton() {
  const { t, lang } = useI18n()
  const { demo } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className="btn-soft w-full"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        try {
          await demo(lang)
          navigate('/app')
        } catch (e) {
          toast({ type: 'error', title: t('common.error_title'), text: e.message })
          setBusy(false)
        }
      }}
    >
      {busy && <Spinner />}
      {t('landing.cta_demo')}
    </button>
  )
}

export function Login() {
  const { t } = useI18n()
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  if (user) return <Navigate to="/app" replace />

  async function submit(e) {
    e.preventDefault()
    const errs = {}
    if (!EMAIL_RE.test(form.email.trim())) errs.email = t('auth.err_email')
    if (!form.password) errs.password = t('auth.err_pw_required')
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      const u = await login({ email: form.email, password: form.password })
      navigate(u.prefs?.onboarded === false ? '/onboarding' : '/app')
    } catch (err) {
      setErrors({ form: err.status === 401 ? t('auth.err_credentials') : err.message })
      setBusy(false)
    }
  }

  return (
    <Shell
      title={t('auth.login_title')}
      subtitle={t('auth.login_sub')}
      footer={
        <>
          {t('auth.no_account')}{' '}
          <Link to="/register" className="font-semibold text-brand">
            {t('auth.register')}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && (
          <p className="rounded-xl bg-danger/10 px-3 py-2.5 text-sm font-medium text-danger" role="alert">
            {errors.form}
          </p>
        )}
        <Field label={t('auth.email')} error={errors.email} htmlFor="email">
          <input id="email" className="field" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label={t('auth.password')} error={errors.password} htmlFor="password">
          <PasswordInput id="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button className="btn-primary w-full" disabled={busy}>
          {busy && <Spinner />}
          {t('auth.login')}
        </button>
        <div className="relative py-1 text-center text-xs text-muted before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-line">
          <span className="relative bg-bg px-3">{t('auth.or')}</span>
        </div>
        <DemoButton />
      </form>
    </Shell>
  )
}

export function Register() {
  const { t, lang } = useI18n()
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  if (user) return <Navigate to="/app" replace />

  async function submit(e) {
    e.preventDefault()
    const errs = {}
    if (form.name.trim().length < 2) errs.name = t('auth.err_name')
    if (!EMAIL_RE.test(form.email.trim())) errs.email = t('auth.err_email')
    if (form.password.length < 8) errs.password = t('auth.err_pw_short')
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      await register({ ...form, lang })
      navigate('/onboarding')
    } catch (err) {
      setErrors(err.fields ? { ...err.fields, email: err.fields.email && err.status === 409 ? t('auth.err_email_taken') : err.fields.email } : { form: err.message })
      setBusy(false)
    }
  }

  const strength = Math.min(4, (form.password.length >= 8) + /[A-Z]/.test(form.password) + /\d/.test(form.password) + /[^A-Za-z0-9]/.test(form.password))

  return (
    <Shell
      title={t('auth.register_title')}
      subtitle={t('auth.register_sub')}
      footer={
        <>
          {t('auth.have_account')}{' '}
          <Link to="/login" className="font-semibold text-brand">
            {t('auth.login')}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && (
          <p className="rounded-xl bg-danger/10 px-3 py-2.5 text-sm font-medium text-danger" role="alert">
            {errors.form}
          </p>
        )}
        <Field label={t('auth.name')} error={errors.name} htmlFor="name">
          <input id="name" className="field" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label={t('auth.email')} error={errors.email} htmlFor="email">
          <input id="email" className="field" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label={t('auth.password')} error={errors.password} hint={t('auth.pw_hint')} htmlFor="password">
          <PasswordInput id="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => (
              <span key={n} className={`h-1 flex-1 rounded-full ${n <= strength ? (strength < 3 ? 'bg-accent' : 'bg-brand') : 'bg-line'}`} />
            ))}
          </div>
        </Field>
        <button className="btn-primary w-full" disabled={busy}>
          {busy && <Spinner />}
          {t('auth.register')}
        </button>
        <div className="relative py-1 text-center text-xs text-muted before:absolute before:inset-x-0 before:top-1/2 before:h-px before:bg-line">
          <span className="relative bg-bg px-3">{t('auth.or')}</span>
        </div>
        <DemoButton />
      </form>
    </Shell>
  )
}
