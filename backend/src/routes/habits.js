import { Router } from 'express'
import { query, transaction } from '../db.js'
import { ApiError } from '../lib/errors.js'
import { applyCompletion, applyUndo, activeHabits, decorateHabit, indexLogs } from '../lib/engine.js'
import { assertId, cleanHabit, dateRange, isRealDate } from '../lib/validate.js'
import { habitRow, loadState, lockUser } from '../lib/state.js'

const router = Router()

router.get('/', async (req, res) => {
  const state = await loadState(req.user.id)
  const idx = indexLogs(state.logs)
  res.json({ habits: activeHabits(state).map((h) => decorateHabit(h, idx, req.today)) })
})

router.post('/', async (req, res) => {
  const h = cleanHabit(req.body || {})
  const { rows } = await query(
    `INSERT INTO habits (user_id, name, icon, color, category, difficulty, schedule, minutes, start_date, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9) RETURNING *`,
    [req.user.id, h.name, h.icon, h.color, h.category, h.difficulty, h.schedule, h.minutes, req.today],
  )
  res.status(201).json(decorateHabit(habitRow(rows[0]), new Map(), req.today))
})

router.put('/:id', async (req, res) => {
  assertId(req.params.id, 'Habit')
  const state = await loadState(req.user.id)
  const existing = state.habits.find((x) => x.id === req.params.id)
  if (!existing) throw new ApiError(404, 'Habit not found')
  const h = cleanHabit(req.body || {}, existing)
  const { rows } = await query(
    `UPDATE habits SET name=$1, icon=$2, color=$3, category=$4, difficulty=$5, schedule=$6, minutes=$7
     WHERE id=$8 AND user_id=$9 RETURNING *`,
    [h.name, h.icon, h.color, h.category, h.difficulty, h.schedule, h.minutes, existing.id, req.user.id],
  )
  res.json(decorateHabit(habitRow(rows[0]), indexLogs(state.logs), req.today))
})

// Deleting a habit also deletes its logs, XP and goals: the foreign keys are ON DELETE CASCADE (see schema.sql).
router.delete('/:id', async (req, res) => {
  assertId(req.params.id, 'Habit')
  const { rowCount } = await query('DELETE FROM habits WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])
  if (!rowCount) throw new ApiError(404, 'Habit not found')
  res.json({ deleted: true })
})

/* ---------------------------------------------------------------- completions */

router.get('/:id/logs', async (req, res) => {
  assertId(req.params.id, 'Habit')
  const own = await query('SELECT 1 FROM habits WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])
  if (!own.rowCount) throw new ApiError(404, 'Habit not found')
  const { from, to } = dateRange(req.query, '9999-12-31')
  const { rows } = await query(
    'SELECT habit_id, log_date FROM habit_logs WHERE habit_id = $1 AND log_date BETWEEN $2 AND $3 ORDER BY log_date',
    [req.params.id, from, to],
  )
  res.json({ logs: rows.map((r) => ({ habitId: r.habit_id, date: r.log_date })) })
})

router.post('/:id/logs', async (req, res) => {
  assertId(req.params.id, 'Habit')
  const date = req.body?.date ?? req.today
  if (!isRealDate(date)) throw new ApiError(400, 'Invalid date', { date: 'Use yyyy-MM-dd' })

  const reward = await transaction(async (db) => {
    await lockUser(db, req.user.id) // serialise this user's writes
    const state = await loadState(req.user.id, db)
    const r = applyCompletion(state, req.params.id, date, req.today) // pure rules: streak, XP, level, badges
    if (r.reward.duplicate) return r.reward // already done: nothing to write, no XP
    const tx = r.state.xpTx.find((t) => t.habitId === req.params.id && t.date === date)
    await db.query('INSERT INTO habit_logs (habit_id, user_id, log_date) VALUES ($1,$2,$3)', [req.params.id, req.user.id, date])
    await db.query(
      'INSERT INTO xp_transactions (habit_id, user_id, log_date, base, bonus, amount) VALUES ($1,$2,$3,$4,$5,$6)',
      [req.params.id, req.user.id, date, tx.base, tx.bonus, tx.amount],
    )
    for (const key of r.reward.newAchievements) {
      await db.query('INSERT INTO achievements (user_id, key, unlocked_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [req.user.id, key, req.today])
    }
    return r.reward
  })
  res.json(reward)
})

router.delete('/:id/logs/:date', async (req, res) => {
  assertId(req.params.id, 'Habit')
  if (!isRealDate(req.params.date)) throw new ApiError(400, 'Invalid date', { date: 'Use yyyy-MM-dd' })
  const result = await transaction(async (db) => {
    await lockUser(db, req.user.id)
    const state = await loadState(req.user.id, db)
    const r = applyUndo(state, req.params.id, req.params.date, req.today)
    // Remove the log AND its XP, otherwise complete → undo → complete would pay twice.
    await db.query('DELETE FROM habit_logs WHERE habit_id = $1 AND log_date = $2 AND user_id = $3', [req.params.id, req.params.date, req.user.id])
    await db.query('DELETE FROM xp_transactions WHERE habit_id = $1 AND log_date = $2 AND user_id = $3', [req.params.id, req.params.date, req.user.id])
    return r.result
  })
  res.json(result)
})

export default router
