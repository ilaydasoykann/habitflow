// Read-only endpoints: logs list, achievements, XP history, notifications, CSV export, analytics, leaderboard, wrapped.
import { Router } from 'express'
import { query } from '../db.js'
import {
  ACHIEVEMENTS, achievementProgress, buildCsv, buildNotifications, buildOverview, levelFromXp, totalXp, XP_BASE,
} from '../lib/engine.js'
import { shift } from '../lib/dates.js'
import { dateRange } from '../lib/validate.js'
import { loadState } from '../lib/state.js'
import { stub } from '../stubs/index.js'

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

// TODO(Person 3): the five below return a fixed example for now. Implement them with the rules in docs/ALGORITHMS.md.
router.get('/analytics/weekly', stub('analytics.weekly'))
router.get('/analytics/monthly', stub('analytics.monthly'))
router.get('/analytics/heatmap', stub('analytics.heatmap'))
router.get('/analytics/insights', stub('analytics.insights'))
router.get('/wrapped/weekly', stub('wrapped.weekly'))

// TODO(Person 3): rank REAL users by XP of the last 7 days. For now: the user's real XP among 5 made-up rivals.
router.get('/leaderboard/weekly', async (req, res) => {
  const from = shift(req.today, -6)
  const { rows } = await query(
    'SELECT COALESCE(SUM(amount), 0)::int AS xp FROM xp_transactions WHERE user_id = $1 AND log_date BETWEEN $2 AND $3',
    [req.user.id, from, req.today],
  )
  const rivals = [['Elif', 410], ['Mert', 355], ['Deniz', 290], ['Ayşe', 230], ['Can', 150]].map(([name, xp], i) => ({ userId: `rival${i}`, name, xp, isMe: false }))
  const list = [...rivals, { userId: req.user.id, name: req.user.name, xp: rows[0].xp, isMe: true }].sort((a, b) => b.xp - a.xp)
  res.json({ from, to: req.today, entries: list.map((e, i) => ({ ...e, rank: i + 1 })) })
})

export default router
