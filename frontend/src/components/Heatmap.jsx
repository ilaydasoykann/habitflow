import { useMemo } from 'react'
import { useI18n } from '../context/I18nContext'
import { weekdayOf } from '../lib/dates'

const alphaFor = (rate) => (rate == null ? null : rate === 0 ? 0 : rate < 34 ? 0.28 : rate < 67 ? 0.5 : rate < 100 ? 0.75 : 1)

/** GitHub-style completion heatmap. `days` = [{ date, done, scheduled, rate }] in ascending order. */
export default function Heatmap({ days }) {
  const { t, weekday, date: fmtDate } = useI18n()
  const cells = useMemo(() => {
    if (!days.length) return []
    const lead = (weekdayOf(days[0].date) + 6) % 7 // Monday = 0
    return [...Array(lead).fill(null), ...days]
  }, [days])

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
        <div className="grid shrink-0 grid-rows-7 gap-1 pr-1 text-[10px] font-medium text-muted" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6, 0].map((d, i) => (
            <span key={d} className="flex h-[14px] items-center leading-none">
              {i % 2 === 0 ? weekday(d, 'short').slice(0, 3) : ''}
            </span>
          ))}
        </div>
        <div className="grid grid-flow-col grid-rows-7 gap-1" role="img" aria-label={t('analytics.heatmap')}>
          {cells.map((c, i) =>
            c ? (
              <span
                key={c.date}
                title={`${fmtDate(c.date, { day: 'numeric', month: 'short', year: 'numeric' })}: ${c.done}/${c.scheduled}`}
                className="h-[14px] w-[14px] rounded-[4px] bg-surface2"
                style={alphaFor(c.rate) ? { backgroundColor: `rgb(var(--brand) / ${alphaFor(c.rate)})` } : c.rate === 0 ? { backgroundColor: 'rgb(var(--danger) / .18)' } : undefined}
              />
            ) : (
              <span key={`pad-${i}`} className="h-[14px] w-[14px]" />
            ),
          )}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-muted">
        <span>{t('analytics.less')}</span>
        {[0.15, 0.28, 0.5, 0.75, 1].map((a) => (
          <span key={a} className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: `rgb(var(--brand) / ${a})` }} />
        ))}
        <span>{t('analytics.more')}</span>
      </div>
    </div>
  )
}
