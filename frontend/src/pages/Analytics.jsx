import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, FileText } from 'lucide-react'
import Heatmap from '../components/Heatmap'
import InsightList from '../components/InsightList'
import { EmptyState, ErrorState, PageHeader, Segmented, Skeleton, Spinner } from '../components/ui'
import { useData, useQuery } from '../context/DataContext'
import { useI18n } from '../context/I18nContext'
import { useChartColors } from '../context/ThemeContext'
import { useToast } from '../context/ToastContext'
import { WEEK_ORDER, shift, todayStr } from '../lib/dates'
import { downloadText } from '../lib/download'
import { api } from '../services/api'

function ChartTip({ active, payload, label, unit = '%' }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      <p className="font-semibold">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="text-muted">
          {p.value}
          {unit}
        </p>
      ))}
    </div>
  )
}

function Card({ title, children, right, className = '' }) {
  return (
    <section className={`card p-5 ${className}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

export default function Analytics() {
  const { t, weekday, date } = useI18n()
  const { toast } = useToast()
  const { refresh } = useData()
  const navigate = useNavigate()
  const colors = useChartColors()
  const [range, setRange] = useState('monthly')
  const [exporting, setExporting] = useState(false)
  const q = useQuery(() => (range === 'weekly' ? api.analytics.weekly() : api.analytics.monthly()), [range])
  const heat = useQuery(() => api.analytics.heatmap({ from: shift(todayStr(), -118), to: todayStr() }))
  const ins = useQuery(() => api.analytics.insights())
  const d = q.data

  async function exportCsv() {
    setExporting(true)
    try {
      const csv = await api.analytics.exportCsv({ from: shift(todayStr(), -364), to: todayStr() })
      downloadText(`habitflow-history-${todayStr()}.csv`, csv)
      toast({ title: t('analytics.exported') })
    } catch (e) {
      toast({ type: 'error', title: t('common.error_title'), text: e.message })
    } finally {
      setExporting(false)
    }
  }

  if (q.error && !d) return <ErrorState error={q.error} onRetry={refresh} />

  const dayData = d?.days.map((x) => ({ label: date(x.date, range === 'weekly' ? { weekday: 'short' } : { day: 'numeric', month: 'short' }), rate: x.rate ?? 0 })) || []
  const habitData = d?.habits.map((h) => ({ name: h.name, rate: h.rate ?? 0, color: h.color })) || []
  const weekdayData = d?.weekdays ? WEEK_ORDER.map((n) => ({ label: weekday(n, 'short'), rate: d.weekdays[n].rate ?? 0 })) : []
  const best = weekdayData.length ? Math.max(...weekdayData.map((x) => x.rate)) : 0
  const tick = { fill: colors.muted, fontSize: 12 }

  return (
    <div>
      <PageHeader
        title={t('analytics.title')}
        subtitle={t('analytics.subtitle')}
        actions={
          <>
            <Segmented value={range} onChange={setRange} label={t('analytics.range')} options={[{ value: 'weekly', label: t('analytics.weekly') }, { value: 'monthly', label: t('analytics.monthly') }]} />
            <button className="btn-soft" onClick={exportCsv} disabled={exporting}>
              {exporting ? <Spinner /> : <Download className="h-4 w-4" />}
              CSV
            </button>
            <button className="btn-soft" onClick={() => navigate('/app/report')}>
              <FileText className="h-4 w-4" />
              PDF
            </button>
          </>
        }
      />

      {!d ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-72 md:col-span-2" />
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      ) : d.summary.scheduled === 0 ? (
        <EmptyState icon="calendar" title={t('analytics.empty_title')} text={t('analytics.empty_text')} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="grid grid-cols-3 gap-4 md:col-span-2">
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('analytics.rate')}</p>
              <p className="font-display text-3xl font-semibold">{d.summary.rate ?? 0}%</p>
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('analytics.completions')}</p>
              <p className="font-display text-3xl font-semibold">{d.summary.done}</p>
              <p className="text-xs text-muted">{t('analytics.of', { n: d.summary.scheduled })}</p>
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">{range === 'weekly' ? t('analytics.vs_prev') : t('analytics.active_days')}</p>
              <p className="font-display text-3xl font-semibold">
                {range === 'weekly' ? (d.summary.delta == null ? '–' : `${d.summary.delta >= 0 ? '+' : ''}${d.summary.delta}`) : d.summary.activeDays}
              </p>
              <p className="text-xs text-muted">{range === 'weekly' ? t('analytics.points') : t('analytics.of_days', { n: 30 })}</p>
            </div>
          </div>

          <Card title={t('analytics.trend')} className="md:col-span-2">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dayData} margin={{ left: -18, right: 8, top: 8 }}>
                  <defs>
                    <linearGradient id="trend" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={colors.brand} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={colors.brand} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={colors.line} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval={range === 'weekly' ? 0 : 4} />
                  <YAxis domain={[0, 100]} tick={tick} tickLine={false} axisLine={false} unit="%" />
                  <Tooltip content={<ChartTip />} />
                  <Area type="monotone" dataKey="rate" stroke={colors.brand} strokeWidth={2.5} fill="url(#trend)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title={t('analytics.by_habit')}>
            <div style={{ height: Math.max(180, habitData.length * 46) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={habitData} layout="vertical" margin={{ left: 0, right: 12 }}>
                  <CartesianGrid stroke={colors.line} strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={tick} tickLine={false} axisLine={false} unit="%" />
                  <YAxis type="category" dataKey="name" width={110} tick={{ ...tick, fill: colors.ink }} tickLine={false} axisLine={false} />
                  <Tooltip content={<ChartTip />} cursor={{ fill: 'rgb(var(--surface2))' }} />
                  <Bar dataKey="rate" radius={[0, 8, 8, 0]} barSize={18}>
                    {habitData.map((h) => (
                      <Cell key={h.name} fill={h.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title={t('analytics.by_weekday')}>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekdayData} margin={{ left: -18, right: 8 }}>
                  <CartesianGrid stroke={colors.line} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} tick={tick} tickLine={false} axisLine={false} unit="%" />
                  <Tooltip content={<ChartTip />} cursor={{ fill: 'rgb(var(--surface2))' }} />
                  <Bar dataKey="rate" radius={[8, 8, 0, 0]}>
                    {weekdayData.map((x) => (
                      <Cell key={x.label} fill={x.rate === best && best > 0 ? colors.accent : colors.brand} fillOpacity={x.rate === best ? 1 : 0.7} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <Card title={t('analytics.heatmap')} className="md:col-span-2">
          {heat.data ? <Heatmap days={heat.data.days} /> : <Skeleton className="h-32" />}
        </Card>
        <Card title={t('analytics.insights')}>{ins.data ? <InsightList items={ins.data.insights} /> : <Skeleton className="h-40" />}</Card>
        <Card title={t('analytics.recs')}>{ins.data ? <InsightList items={ins.data.recommendations} /> : <Skeleton className="h-40" />}</Card>
      </div>
    </div>
  )
}
