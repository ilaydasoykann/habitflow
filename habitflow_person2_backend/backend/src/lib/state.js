// Loads one user's data from PostgreSQL into the plain-object "state" shape that the rule engine (engine.js) works on.
// Pattern for every write:  state = loadState()  →  engine function (pure)  →  save only what changed.
import { query } from '../db.js'

const habitRow = (r) => ({
  id: r.id, name: r.name, icon: r.icon, color: r.color, category: r.category, difficulty: r.difficulty,
  schedule: r.schedule, minutes: r.minutes, startDate: r.start_date, archived: r.archived, createdAt: r.created_at,
})
const goalRow = (r) => ({ id: r.id, title: r.title, type: r.type, target: r.target, habitId: r.habit_id, deadline: r.deadline, startDate: r.start_date })

export async function loadState(userId, db = { query }) {
  // One after another: a transaction uses a single connection, which can only run one query at a time.
  const habits = await db.query('SELECT * FROM habits WHERE user_id = $1 ORDER BY created_at, name', [userId])
  const logs = await db.query('SELECT habit_id, log_date FROM habit_logs WHERE user_id = $1', [userId])
  const moods = await db.query('SELECT entry_date, mood, energy, note FROM mood_entries WHERE user_id = $1 ORDER BY entry_date', [userId])
  const goals = await db.query('SELECT * FROM goals WHERE user_id = $1 ORDER BY start_date, title', [userId])
  const xp = await db.query('SELECT habit_id, log_date, base, bonus, amount FROM xp_transactions WHERE user_id = $1', [userId])
  const ach = await db.query('SELECT key, unlocked_at FROM achievements WHERE user_id = $1', [userId])
  return {
    habits: habits.rows.map(habitRow),
    logs: logs.rows.map((r) => ({ habitId: r.habit_id, date: r.log_date })),
    moods: moods.rows.map((r) => ({ date: r.entry_date, mood: r.mood, energy: r.energy, note: r.note })),
    goals: goals.rows.map(goalRow),
    xpTx: xp.rows.map((r) => ({ id: `${r.habit_id}:${r.log_date}`, habitId: r.habit_id, date: r.log_date, base: r.base, bonus: r.bonus, amount: r.amount })),
    achievements: ach.rows.map((r) => ({ key: r.key, unlockedAt: r.unlocked_at })),
  }
}

export { habitRow, goalRow }

/** Lock the user's row for the rest of the transaction: two quick taps can't both pay XP. */
export const lockUser = (client, userId) => client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId])
