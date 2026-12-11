import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, FileText, LogOut, Monitor, Moon, RotateCcw, Sun } from 'lucide-react'
import { Field, PageHeader, Segmented, Spinner } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useTheme } from '../context/ThemeContext'
import { useToast } from '../context/ToastContext'
import { shift, todayStr } from '../lib/dates'
import { downloadText } from '../lib/download'
import { api, isMock } from '../services/api'

function Section({ title, children }) {
  return (
    <section className="card p-5">
      <h2 className="mb-4 text-xl font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export default function Settings() {
  const { t, lang, setLang } = useI18n()
  const { theme, setTheme } = useTheme()
  const { user, updateProfile, logout, demo } = useAuth()
  const { toast } = useToast()
  const { refresh } = useData()
  const navigate = useNavigate()
  const [name, setName] = useState(user?.name || '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')

  async function saveName(e) {
    e.preventDefault()
    if (name.trim().length < 2) return setErr(t('auth.err_name'))
    setErr('')
    setBusy('name')
    try {
      await updateProfile({ name })
      toast({ title: t('settings.saved') })
    } catch (e2) {
      toast({ type: 'error', title: t('common.error_title'), text: e2.message })
    } finally {
      setBusy('')
    }
  }

  async function exportCsv() {
    setBusy('csv')
    try {
      downloadText(`habitflow-history-${todayStr()}.csv`, await api.analytics.exportCsv({ from: shift(todayStr(), -364), to: todayStr() }))
      toast({ title: t('analytics.exported') })
    } catch (e) {
      toast({ type: 'error', title: t('common.error_title'), text: e.message })
    } finally {
      setBusy('')
    }
  }

  async function resetDemo() {
    setBusy('demo')
    try {
      await demo(lang)
      refresh()
      toast({ title: t('settings.demo_reset_done') })
    } finally {
      setBusy('')
    }
  }

  const changeLang = (v) => {
    setLang(v)
    api.auth.updateMe({ prefs: { lang: v } }).catch(() => {})
  }

  return (
    <div>
      <PageHeader title={t('settings.title')} subtitle={user?.email} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Section title={t('settings.profile')}>
          <form onSubmit={saveName} className="space-y-4" noValidate>
            <Field label={t('auth.name')} error={err} htmlFor="s-name">
              <input id="s-name" className="field" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <button className="btn-primary" disabled={busy === 'name'}>
              {busy === 'name' && <Spinner />}
              {t('common.save')}
            </button>
          </form>
        </Section>

        <Section title={t('settings.appearance')}>
          <div className="space-y-5">
            <div>
              <span className="label">{t('settings.theme')}</span>
              <Segmented
                value={theme}
                onChange={setTheme}
                label={t('settings.theme')}
                options={[
                  { value: 'light', label: <span className="flex items-center gap-1.5"><Sun className="h-4 w-4" />{t('settings.light')}</span> },
                  { value: 'dark', label: <span className="flex items-center gap-1.5"><Moon className="h-4 w-4" />{t('settings.dark')}</span> },
                  { value: 'system', label: <span className="flex items-center gap-1.5"><Monitor className="h-4 w-4" />{t('settings.system')}</span> },
                ]}
              />
            </div>
            <div>
              <span className="label">{t('settings.language')}</span>
              <Segmented value={lang} onChange={changeLang} label={t('settings.language')} options={[{ value: 'en', label: 'English' }, { value: 'tr', label: 'Türkçe' }]} />
            </div>
          </div>
        </Section>

        <Section title={t('settings.data')}>
          <p className="mb-4 text-sm text-muted">{t('settings.data_text')}</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-soft" onClick={exportCsv} disabled={busy === 'csv'}>
              {busy === 'csv' ? <Spinner /> : <Download className="h-4 w-4" />}
              {t('settings.export_csv')}
            </button>
            <button className="btn-soft" onClick={() => navigate('/app/report')}>
              <FileText className="h-4 w-4" />
              {t('settings.export_pdf')}
            </button>
          </div>
        </Section>

        <Section title={t('settings.account')}>
          <div className="flex flex-wrap gap-2">
            {isMock && user?.isDemo && (
              <button className="btn-soft" onClick={resetDemo} disabled={busy === 'demo'}>
                {busy === 'demo' ? <Spinner /> : <RotateCcw className="h-4 w-4" />}
                {t('settings.demo_reset')}
              </button>
            )}
            <button className="btn-soft hover:!text-danger" onClick={() => { logout(); navigate('/') }}>
              <LogOut className="h-4 w-4" />
              {t('nav.logout')}
            </button>
          </div>
          {isMock && <p className="mt-4 text-xs text-muted">{t('settings.mock_note')}</p>}
        </Section>
      </div>
    </div>
  )
}
