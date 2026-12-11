export function LogoMark({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="18" className="fill-brand" />
      <path d="M14 38c6-12 14-12 18-4s12 8 18-6" fill="none" stroke="rgb(var(--brand-ink))" strokeWidth="6" strokeLinecap="round" />
      <circle cx="46" cy="20" r="5" className="fill-accent" />
    </svg>
  )
}

export function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="font-display text-xl font-semibold tracking-tight">HabitFlow</span>
    </span>
  )
}
