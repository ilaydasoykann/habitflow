import { Router } from 'express'
import { query } from '../db.js'
import { ApiError } from '../lib/errors.js'
import { goalProgress } from '../lib/engine.js'
import { assertId, cleanGoal } from '../lib/validate.js'
import { goalRow, loadState } from '../lib/state.js'

const router = Router()

// A goal plus its computed progress (current, percent, reached, daysLeft) and the habit's name/icon.
function decorate(goal, state, today) {
  const habit = goal.habitId ? state.habits.find((h) => h.id === goal.habitId) : null
  return { ...goal, habitName: habit?.name ?? null, habitIcon: habit?.icon ?? null, ...goalProgress(goal, state, today) }
}

router.get('/', async (req, res) => {
  const state = await loadState(req.user.id)
  res.json({ goals: state.goals.map((g) => decorate(g, state, req.today)) })
})

router.post('/', async (req, res) => {
  const state = await loadState(req.user.id)
  const g = cleanGoal(req.body || {}, new Map(state.habits.map((h) => [h.id, h])))
  const { rows } = await query(
    'INSERT INTO goals (user_id, habit_id, title, type, target, deadline, start_date) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [req.user.id, g.habitId, g.title, g.type, g.target, g.deadline, req.today],
  )
  res.status(201).json(decorate(goalRow(rows[0]), state, req.today))
})

router.put('/:id', async (req, res) => {
  assertId(req.params.id, 'Goal')
  const state = await loadState(req.user.id)
  const existing = state.goals.find((g) => g.id === req.params.id)
  if (!existing) throw new ApiError(404, 'Goal not found')
  const g = cleanGoal(req.body || {}, new Map(state.habits.map((h) => [h.id, h])), existing)
  const { rows } = await query(
    'UPDATE goals SET habit_id=$1, title=$2, type=$3, target=$4, deadline=$5 WHERE id=$6 AND user_id=$7 RETURNING *',
    [g.habitId, g.title, g.type, g.target, g.deadline, existing.id, req.user.id],
  )
  res.json(decorate(goalRow(rows[0]), state, req.today))
})

router.delete('/:id', async (req, res) => {
  assertId(req.params.id, 'Goal')
  const { rowCount } = await query('DELETE FROM goals WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])
  if (!rowCount) throw new ApiError(404, 'Goal not found')
  res.json({ deleted: true })
})

export default router
