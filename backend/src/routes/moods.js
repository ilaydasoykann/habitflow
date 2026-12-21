import { Router } from 'express'
import { query, transaction } from '../db.js'
import { ApiError } from '../lib/errors.js'
import { applyMood, moodLinks } from '../lib/engine.js'
import { dateRange, isRealDate } from '../lib/validate.js'
import { loadState, lockUser } from '../lib/state.js'

const router = Router()

router.get('/', async (req, res) => {
  const { from, to } = dateRange(req.query, '9999-12-31')
  const { rows } = await query(
    'SELECT entry_date, mood, energy, note FROM mood_entries WHERE user_id = $1 AND entry_date BETWEEN $2 AND $3 ORDER BY entry_date',
    [req.user.id, from, to],
  )
  res.json({ moods: rows.map((r) => ({ date: r.entry_date, mood: r.mood, energy: r.energy, note: r.note })) })
})

// Mood ↔ habit correlation (ALGORITHMS.md §7). Must stay ABOVE '/:date' so "links" is not read as a date.
router.get('/links', async (req, res) => {
  res.json({ links: moodLinks(await loadState(req.user.id), req.today) })
})

// Create or replace the mood entry of a day (one entry per day).
router.put('/:date', async (req, res) => {
  if (!isRealDate(req.params.date)) throw new ApiError(400, 'Invalid mood entry', { date: 'Use yyyy-MM-dd' })
  const result = await transaction(async (db) => {
    await lockUser(db, req.user.id)
    const state = await loadState(req.user.id, db)
    const r = applyMood(state, { ...(req.body || {}), date: req.params.date }, req.today) // validates + decides badges
    await db.query(
      `INSERT INTO mood_entries (user_id, entry_date, mood, energy, note) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (user_id, entry_date) DO UPDATE SET mood = EXCLUDED.mood, energy = EXCLUDED.energy, note = EXCLUDED.note`,
      [req.user.id, r.mood.date, r.mood.mood, r.mood.energy, r.mood.note],
    )
    for (const key of r.newAchievements) {
      await db.query('INSERT INTO achievements (user_id, key, unlocked_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [req.user.id, key, req.today])
    }
    return { mood: r.mood, newAchievements: r.newAchievements }
  })
  res.json(result)
})

export default router
