// Read-only endpoints: logs list, achievements, XP history, notifications, CSV export, analytics, leaderboard, wrapped.
import { Router } from 'express'
import { query } from '../db.js'
import {
  ACHIEVEMENTS, achievementProgress, buildCsv, buildHeatmap, buildInsights, buildMonthly, buildNotifications, buildOverview, buildWeekly,
  buildWrapped, levelFromXp, totalXp, XP_BASE,
} from '../lib/engine.js'
import { diffDays, shift } from '../lib/dates.js'
import { ApiError } from '../lib/errors.js'
import { dateRange } from '../lib/validate.js'
import { loadState } from '../lib/state.js'

const router = Router()

// All completions in a range (the calendar uses this).
router.get('/logs', async (req, res) => {
  const { from, to } = dateRange(req.query, '9999-12-31')
  const { rows } = await query(
    'SELECT habit_id, log_date FROM habit_logs WHERE user_id = $1 AND log_date BETWEEN $2 AND $3 ORDER BY log_date',
    [req.user.id, from, to],
  )
  res.json({ logs: rows.map((r) => ({ habitId: r.habit_id, date: r.log_date })) })
})

/* ------------------------------------------------------------ gamification */

router.get('/achievements', async (req, res) => {
  const state = await loadState(req.user.id)
  const progress = achievementProgress(state, req.today)
  const have = new Map(state.achievements.map((a) => [a.key, a.unlockedAt]))
  res.json({
    achievements: ACHIEVEMENTS.map((a) => ({
      key: a.key, icon: a.icon, target: a.target, progress: progress[a.key], unlocked: have.has(a.key), unlockedAt: have.get(a.key) || null,
    })),
  })
})

router.get('/xp/history', async (req, res) => {
  const state = await loadState(req.user.id)
  const habits = new Map(state.habits.map((h) => [h.id, h]))
  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 200)
  const items = state.xpTx
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, limit)
    .map((t) => ({ ...t, habit: habits.get(t.habitId)?.name ?? null, icon: habits.get(t.habitId)?.icon ?? null }))
  const total = totalXp(state)
  res.json({ total, level: levelFromXp(total), items, xpBase: XP_BASE })
})

// Computed on the fly from the user's data; nothing is stored.
router.get('/notifications', async (req, res) => {
  const state = await loadState(req.user.id)
  res.json({ notifications: buildNotifications(state, req.today) })
})

/* ------------------------------------------------------------------- export */

router.get('/analytics/export', async (req, res) => {
  const { from, to } = dateRange(req.query, req.today)
  const state = await loadState(req.user.id)
  res.type('text/csv').set('Content-Disposition', `attachment; filename="habitflow-history-${req.today}.csv"`).send(buildCsv(state, from, to))
})

/* ---------------------------------------------------------------- analytics */

// The dashboard needs this one to show today's progress, XP and level, so it is real (it calls the shared rule engine).
router.get('/analytics/overview', async (req, res) => {
  const state = await loadState(req.user.id)
  res.json(buildOverview(state, req.today, req.user))
})

router.get('/analytics/weekly', async (req, res) => {
  res.json(buildWeekly(await loadState(req.user.id), req.today))
})

router.get('/analytics/monthly', async (req, res) => {
  res.json(buildMonthly(await loadState(req.user.id), req.today))
})

const MAX_HEATMAP_DAYS = 731 // two years; without a limit ?from=0001-01-01 would keep the server busy for a long time
router.get('/analytics/heatmap', async (req, res) => {
  const { to } = dateRange(req.query, req.today)
  const from = req.query.from || shift(to, -118)
  if (diffDays(to, from) >= MAX_HEATMAP_DAYS) throw new ApiError(400, 'Validation failed', { from: `At most ${MAX_HEATMAP_DAYS} days` })
  res.json(buildHeatmap(await loadState(req.user.id), from, to))
})

router.get('/analytics/insights', async (req, res) => {
  res.json(buildInsights(await loadState(req.user.id), req.today))
})

router.get('/wrapped/weekly', async (req, res) => {
  res.json(buildWrapped(await loadState(req.user.id), req.today))
})

/* -------------------------------------------------------------- leaderboard */

const LEADERBOARD_SIZE = 20
// Sample rivals, shown ONLY to the demo user (otherwise the demo board would have a single row).
const DEMO_RIVALS = [['Elif', 410], ['Mert', 355], ['Deniz', 290], ['Ayşe', 230], ['Can', 150]].map(([name, xp], i) => ({ userId: `rival${i}`, name, xp }))

// XP earned in the last 7 days. Real users are ranked against real users; the demo account's made-up XP never competes with them.
router.get('/leaderboard/weekly', async (req, res) => {
  const from = shift(req.today, -6)
  const { rows } = await query(
    `SELECT u.id AS "userId", u.name, COALESCE(SUM(x.amount), 0)::int AS xp
     FROM users u
     LEFT JOIN xp_transactions x ON x.user_id = u.id AND x.log_date BETWEEN $2 AND $3
     WHERE u.id = $1 OR (NOT u.is_demo AND NOT $4::boolean)
     GROUP BY u.id
     HAVING u.id = $1 OR SUM(x.amount) > 0`,
    [req.user.id, from, req.today, req.user.is_demo],
  )
  const ranked = [...rows, ...(req.user.is_demo ? DEMO_RIVALS : [])]
    .sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name))
    .map((e, i) => ({ rank: i + 1, ...e, isMe: e.userId === req.user.id }))
  // The top of the board, plus the user's own row when they are further down.
  res.json({ from, to: req.today, entries: ranked.filter((e) => e.rank <= LEADERBOARD_SIZE || e.isMe) })
})

export default router
