import { Link } from 'react-router-dom'
import { LogoMark } from '../components/Logo'
import { useI18n } from '../context/I18nContext'

export default function NotFound() {
  const { t } = useI18n()
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <LogoMark className="mb-6 h-16 w-16" />
      <p className="font-display text-7xl font-semibold text-brand">404</p>
      <h1 className="mt-2 text-3xl font-semibold">{t('nf.title')}</h1>
      <p className="mt-2 max-w-sm text-muted">{t('nf.text')}</p>
      <Link to="/" className="btn-primary mt-8">
        {t('nf.home')}
      </Link>
    </div>
  )
}
