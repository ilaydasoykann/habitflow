import { ErrorState, PageHeader, Skeleton, cn } from '../components/ui'
import { useData, useQuery } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { api } from '../services/api'

const MEDAL = ['🥇', '🥈', '🥉']

export default function Leaderboard() {
  const { t, date } = useI18n()
  const { refresh } = useData()
  const { data, error } = useQuery(() => api.leaderboard.weekly())
  if (error && !data) return <ErrorState error={error} onRetry={refresh} />
  const max = Math.max(1, ...(data?.entries.map((e) => e.xp) || [1]))

  return (
    <div>
      <PageHeader title={t('lb.title')} subtitle={data ? `${date(data.from)} – ${date(data.to)}` : t('lb.subtitle')} />
      {!data ? (
        <Skeleton className="h-96" />
      ) : (
        <>
          <ol className="card divide-y divide-line/70 overflow-hidden">
            {data.entries.map((e) => (
              <li key={e.userId} className={cn('flex items-center gap-4 px-4 py-4 sm:px-6', e.isMe && 'bg-brand/10')}>
                <span className="w-9 text-center font-display text-2xl font-semibold">{MEDAL[e.rank - 1] || e.rank}</span>
                <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold', e.isMe ? 'bg-brand text-brand-ink' : 'bg-surface2 text-muted')}>{e.name[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {e.name} {e.isMe && <span className="chip ml-1 !bg-brand !text-brand-ink">{t('lb.you')}</span>}
                  </p>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface2">
                    <div className="h-full rounded-full bg-brand transition-all duration-700" style={{ width: `${(e.xp / max) * 100}%` }} />
                  </div>
                </div>
                <span className="font-display text-xl font-semibold">{e.xp} <span className="text-xs font-sans font-semibold text-muted">XP</span></span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-center text-xs text-muted">{t('lb.note')}</p>
        </>
      )}
    </div>
  )
}
