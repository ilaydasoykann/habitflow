import { useI18n } from '../context/I18nContext'
import { describeInsight } from '../lib/insightText'
import { HabitIcon, cn } from './ui'

const TONES = {
  good: 'bg-brand/10 text-brand',
  warn: 'bg-accent/15 text-accent',
  info: 'bg-surface2 text-muted',
  rec: 'bg-brand/10 text-brand',
}

export default function InsightList({ items, dense = false }) {
  const { t, weekday } = useI18n()
  return (
    <ul className="space-y-2.5">
      {items.map((item) => {
        const d = describeInsight(item, t, weekday)
        return (
          <li key={item.id} className={cn('flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5', dense && 'p-3')}>
            <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', TONES[d.tone])}>
              <HabitIcon name={d.icon} className="h-4 w-4" />
            </span>
            <p className="text-sm leading-relaxed">{d.text}</p>
          </li>
        )
      })}
    </ul>
  )
}
