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

/** Replace ALL of a user's data with `state` (demo reset). Bulk inserts keep it fast. Call it inside a transaction. */
export async function replaceState(db, userId, state) {
  // Deleting the habits also deletes their logs, XP and linked goals (ON DELETE CASCADE).
  for (const table of ['habits', 'goals', 'mood_entries', 'achievements']) await db.query(`DELETE FROM ${table} WHERE user_id = $1`, [userId])
  const col = (rows, key) => rows.map((r) => r[key])
  for (const h of state.habits) {
    await db.query(
      `INSERT INTO habits (id, user_id, name, icon, color, category, difficulty, schedule, minutes, start_date, archived, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [h.id, userId, h.name, h.icon, h.color, h.category, h.difficulty, h.schedule, h.minutes, h.startDate, h.archived, h.createdAt],
    )
  }
  await db.query('INSERT INTO habit_logs (user_id, habit_id, log_date) SELECT $1::uuid, t.* FROM unnest($2::uuid[], $3::date[]) AS t', [
    userId, col(state.logs, 'habitId'), col(state.logs, 'date'),
  ])
  await db.query(
    `INSERT INTO xp_transactions (user_id, habit_id, log_date, base, bonus, amount)
     SELECT $1::uuid, t.* FROM unnest($2::uuid[], $3::date[], $4::int[], $5::int[], $6::int[]) AS t`,
    [userId, col(state.xpTx, 'habitId'), col(state.xpTx, 'date'), col(state.xpTx, 'base'), col(state.xpTx, 'bonus'), col(state.xpTx, 'amount')],
  )
  await db.query(
    `INSERT INTO mood_entries (user_id, entry_date, mood, energy, note)
     SELECT $1::uuid, t.* FROM unnest($2::date[], $3::smallint[], $4::smallint[], $5::text[]) AS t`,
    [userId, col(state.moods, 'date'), col(state.moods, 'mood'), col(state.moods, 'energy'), col(state.moods, 'note')],
  )
  await db.query('INSERT INTO achievements (user_id, key, unlocked_at) SELECT $1::uuid, t.* FROM unnest($2::text[], $3::date[]) AS t', [
    userId, col(state.achievements, 'key'), col(state.achievements, 'unlockedAt'),
  ])
  for (const g of state.goals) {
    await db.query('INSERT INTO goals (id, user_id, habit_id, title, type, target, deadline, start_date) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [
      g.id, userId, g.habitId, g.title, g.type, g.target, g.deadline, g.startDate,
    ])
  }
}

/** Lock the user's row for the rest of the transaction: two quick taps can't both pay XP. */
export const lockUser = (client, userId) => client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId])
