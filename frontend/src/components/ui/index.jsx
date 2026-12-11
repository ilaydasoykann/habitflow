import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import clsx from 'clsx'
import { Loader2, X } from 'lucide-react'
import { ICONS } from '../../data/meta'
import { useI18n } from '../../context/I18nContext'

export const cn = clsx

export function HabitIcon({ name, className = 'h-5 w-5' }) {
  const Icon = ICONS[name] || ICONS.sparkles
  return <Icon className={className} aria-hidden="true" />
}

/** Round coloured badge holding a habit icon. */
export function IconBadge({ icon, color = '#16a37a', size = 'md', className }) {
  const dims = { sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-14 w-14' }[size]
  const ic = { sm: 'h-4 w-4', md: 'h-5 w-5', lg: 'h-7 w-7' }[size]
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-xl', dims, className)} style={{ backgroundColor: `${color}22`, color }}>
      <HabitIcon name={icon} className={ic} />
    </span>
  )
}

export function Spinner({ className = 'h-4 w-4' }) {
  return <Loader2 className={cn('animate-spin', className)} />
}

export function Skeleton({ className }) {
  return <div className={cn('skeleton rounded-xl', className)} aria-hidden="true" />
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 animate-rise">
      <div>
        <h1 className="text-3xl font-semibold sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function EmptyState({ icon = 'sparkles', title, text, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-12 text-center animate-rise">
      <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand/10 text-brand">
        <HabitIcon name={icon} className="h-8 w-8" />
      </span>
      <h3 className="text-xl font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  const { t } = useI18n()
  return (
    <div className="card flex flex-col items-center gap-3 p-8 text-center">
      <p className="font-semibold">{t('common.error_title')}</p>
      <p className="text-sm text-muted">{error?.message}</p>
      {onRetry && (
        <button className="btn-soft" onClick={onRetry}>
          {t('common.retry')}
        </button>
      )}
    </div>
  )
}

export function ProgressBar({ value, color, className }) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-surface2', className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-brand transition-all duration-700 ease-out" style={{ width: `${Math.min(100, Math.max(0, value))}%`, ...(color ? { backgroundColor: color } : {}) }} />
    </div>
  )
}

export function ProgressRing({ value = 0, size = 112, stroke = 10, color = 'rgb(var(--brand))', children }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const off = c * (1 - Math.min(100, Math.max(0, value)) / 100)
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--surface2))" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={off}
          style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}

export function Segmented({ options, value, onChange, className, label }) {
  return (
    <div className={cn('inline-flex rounded-xl bg-surface2 p-1', className)} role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('rounded-lg px-3 py-1.5 text-sm font-semibold transition', value === o.value ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>
      )}
    </div>
  )
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn('relative h-6 w-11 rounded-full transition', checked ? 'bg-brand' : 'bg-line')}>
      <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}

export function Modal({ open, onClose, title, children, wide = false, footer }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const timer = setTimeout(() => ref.current?.querySelector('input,select,textarea,button[data-autofocus]')?.focus(), 60)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      clearTimeout(timer)
    }
  }, [open, onClose])
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4">
          <motion.div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ type: 'spring', damping: 28, stiffness: 340 }}
            className={cn('relative flex max-h-[92vh] w-full flex-col rounded-t-3xl border border-line bg-surface shadow-pop sm:rounded-3xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}
          >
            <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
              <h2 className="text-xl font-semibold">{title}</h2>
              <button onClick={onClose} className="rounded-lg p-1 text-muted hover:bg-surface2 hover:text-ink" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-5">{children}</div>
            {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-4">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function ConfirmDialog({ open, onClose, onConfirm, title, text, confirmLabel, busy }) {
  const { t } = useI18n()
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button className="btn-soft" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn-danger" onClick={onConfirm} disabled={busy} data-autofocus>
            {busy && <Spinner />}
            {confirmLabel || t('common.delete')}
          </button>
        </>
      }
    >
      <p className="text-sm text-muted">{text}</p>
    </Modal>
  )
}

export function StatTile({ icon, label, value, sub, tone = 'brand' }) {
  const tones = { brand: 'bg-brand/10 text-brand', accent: 'bg-accent/15 text-accent', danger: 'bg-danger/10 text-danger' }
  return (
    <div className="card p-4">
      <div className="flex items-center gap-3">
        <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', tones[tone])}>
          <HabitIcon name={icon} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
          <p className="font-display text-2xl font-semibold leading-tight">{value}</p>
        </div>
      </div>
      {sub && <p className="mt-2 truncate text-xs text-muted">{sub}</p>}
    </div>
  )
}
