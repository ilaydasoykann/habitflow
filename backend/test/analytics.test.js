import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { api, closeDb, day, habitBody, newUser, resetDb, TODAY } from './helpers.js'

beforeAll(resetDb)
afterAll(closeDb)

const sample = (name) => JSON.parse(readFileSync(new URL(`../../docs/samples/${name}.json`, import.meta.url), 'utf8'))
const keys = (o) => Object.keys(o).sort()

/** A user with one daily habit that started 13 days ago, completed on the given day offsets (inside the 7-day edit window). */
async function userWithHabit(offsets, over) {
  const u = await newUser()
  const habit = (await api(u.token, day(-13)).post('/api/habits', habitBody(over))).body
  for (const o of offsets) {
    const r = await u.http.post(`/api/habits/${habit.id}/logs`, { date: day(o) })
    expect(r.status).toBeLessThan(300)
  }
  return { ...u, habit }
}

describe('analytics', () => {
  it('weekly: counts the last 7 days and compares them with the 7 before', async () => {
    const { http, habit } = await userWithHabit([-7, -2, -1, 0])
    const w = (await http.get('/api/analytics/weekly')).body
    expect(w).toMatchObject({ from: day(-6), to: TODAY })
    expect(w.days).toHaveLength(7)
    expect(w.days[6]).toEqual({ date: TODAY, scheduled: 1, done: 1, rate: 100 })
    expect(w.days[0]).toEqual({ date: day(-6), scheduled: 1, done: 0, rate: 0 })
    expect(w.summary).toEqual({ scheduled: 7, done: 3, rate: 43, previousRate: 14, delta: 29 }) // 3/7 vs 1/7
    expect(w.habits).toEqual([{ habitId: habit.id, name: 'Read', icon: 'book', color: '#16a37a', scheduled: 7, done: 3, rate: 43 }])
  })

  it('monthly: days before the habit started are not counted as missed', async () => {
    const { http } = await userWithHabit([-1, 0])
    const m = (await http.get('/api/analytics/monthly')).body
    expect(m.days).toHaveLength(30)
    expect(m.days[0]).toEqual({ date: day(-29), scheduled: 0, done: 0, rate: null })
    expect(m.summary).toEqual({ scheduled: 14, done: 2, rate: 14, activeDays: 2 })
    expect(m.weekdays).toHaveLength(7)
    expect(m.weekdays[1]).toEqual({ day: 1, scheduled: 2, done: 1, rate: 50 }) // TODAY is a Monday
  })

  it('heatmap: 119 days by default, honours from/to, rejects bad or huge ranges', async () => {
    const { http } = await userWithHabit([0])
    const all = (await http.get('/api/analytics/heatmap')).body.days
    expect(all).toHaveLength(119)
    expect(all.at(-1)).toEqual({ date: TODAY, scheduled: 1, done: 1, rate: 100 })
    expect((await http.get(`/api/analytics/heatmap?from=${day(-2)}&to=${day(-1)}`)).body.days.map((d) => d.date)).toEqual([day(-2), day(-1)])
    expect((await http.get('/api/analytics/heatmap?from=2026-02-31')).status).toBe(400)
    expect((await http.get('/api/analytics/heatmap?from=0001-01-01')).status).toBe(400)
  })

  it('insights: no_data for a new user, then real findings about the user\'s own habit', async () => {
    const empty = await newUser()
    expect((await empty.http.get('/api/analytics/insights')).body).toEqual({ insights: [{ id: 'no_data', type: 'no_data', tone: 'info', params: {} }], recommendations: [] })
    const { http } = await userWithHabit([-3, -2, -1, 0], { name: 'Yoga' })
    const { insights, recommendations } = (await http.get('/api/analytics/insights')).body
    expect(insights.find((i) => i.type === 'best_habit').params).toMatchObject({ habit: 'Yoga', rate: 29 }) // 4 of 14
    expect(insights.find((i) => i.type === 'streak_milestone').params).toMatchObject({ streak: 4, target: 7, left: 3 })
    expect(recommendations.length).toBeGreaterThan(0)
  })

  it('wrapped: totals, top habit and XP of the last 7 days only', async () => {
    const { http } = await userWithHabit([-7, -1, 0])
    await http.put(`/api/moods/${TODAY}`, { mood: 5, energy: 3 })
    await http.put(`/api/moods/${day(-1)}`, { mood: 4, energy: 3 })
    const w = (await http.get('/api/wrapped/weekly')).body
    expect(keys(w)).toEqual(keys(sample('wrapped.weekly')))
    // medium habit: day -1 = 40+2, today = 40+4. Day -7 is outside the window.
    expect(w).toMatchObject({ completions: 2, scheduled: 7, xpGained: 86, avgMood: 4.5, avgEnergy: 3, topHabit: { name: 'Read', count: 2 }, streak: { days: 2 } })
  })

  it('mood links: compares mood on done and skipped days, needs 3 of each', async () => {
    const { http, habit } = await userWithHabit([-2, -1, 0])
    for (const o of [-2, -1, 0]) await http.put(`/api/moods/${day(o)}`, { mood: 5, energy: 4 })
    for (const o of [-4, -3]) await http.put(`/api/moods/${day(o)}`, { mood: 2, energy: 2 })
    expect((await http.get('/api/moods/links')).body).toEqual({ links: [] })
    await http.put(`/api/moods/${day(-5)}`, { mood: 2, energy: 2 })
    expect((await http.get('/api/moods/links')).body.links).toEqual([
      { habitId: habit.id, habit: 'Read', icon: 'book', color: '#16a37a', moodWith: 5, moodWithout: 2, moodDiff: 3, energyDiff: 2, nWith: 3, nWithout: 3 },
    ])
  })
})

describe('demo account and leaderboard', () => {
  let demo
  beforeAll(async () => {
    const r = await api().post('/api/auth/demo', { lang: 'tr' })
    expect(r.status).toBe(200)
    demo = { ...r.body, http: api(r.body.token) }
  })

  it('has 90 days of history that meets the demo requirements (ALGORITHMS §12)', async () => {
    expect(demo.user).toMatchObject({ isDemo: true, name: 'Demo Kullanıcı', createdAt: day(-89), prefs: { lang: 'tr', onboarded: true } })
    const { habits } = (await demo.http.get('/api/habits')).body
    expect(habits).toHaveLength(5)
    expect(habits.find((h) => h.name === '2 litre su iç').currentStreak).toBeGreaterThanOrEqual(30)
    const { today } = (await demo.http.get('/api/analytics/overview')).body
    expect(today.done).toBeGreaterThan(0)
    expect(today.done).toBeLessThan(today.scheduled)
    const badges = Object.fromEntries((await demo.http.get('/api/achievements')).body.achievements.map((a) => [a.key, a.unlocked]))
    expect(badges).toMatchObject({ unstoppable: true, habit_master: true, mood_explorer: true, perfectionist: false })
    expect((await demo.http.get('/api/goals')).body.goals).toHaveLength(3)
    expect((await demo.http.get('/api/moods')).body.moods.length).toBeGreaterThan(60)
    expect((await demo.http.get('/api/moods/links')).body.links.length).toBeGreaterThan(0)
  })

  it('answers with exactly the documented fields', async () => {
    for (const name of ['weekly', 'monthly', 'heatmap', 'insights']) {
      const { body } = await demo.http.get(`/api/analytics/${name}`)
      const doc = sample(`analytics.${name}`)
      for (const k of keys(doc)) {
        expect(body, `${name}.${k}`).toHaveProperty(k)
        if (Array.isArray(doc[k])) expect(keys(body[k][0]), `${name}.${k}[0]`).toEqual(keys(doc[k][0]))
      }
    }
  })

  it('signing in again resets the data, even for two visitors at the same moment', async () => {
    const extra = await demo.http.post('/api/habits', habitBody({ name: 'Left by a visitor' }))
    expect(extra.status).toBeLessThan(300)
    const both = await Promise.all([api().post('/api/auth/demo', { lang: 'en' }), api().post('/api/auth/demo', { lang: 'en' })])
    expect(both.map((r) => r.status)).toEqual([200, 200])
    const { habits } = (await demo.http.get('/api/habits')).body
    expect(habits.map((h) => h.name).sort()).toEqual(['Deep study session', 'Drink 2L water', 'Meditate 10 min', 'Morning run', 'Read 20 pages'])
  })

  it('leaderboard ranks real users by XP; demo XP and sample rivals stay on the demo board', async () => {
    const a = await userWithHabit([-1, 0], { difficulty: 'hard' })
    const b = await userWithHabit([0], { difficulty: 'easy' })
    const idle = await newUser()
    const board = (await b.http.get('/api/leaderboard/weekly')).body
    expect(board).toMatchObject({ from: day(-6), to: TODAY })
    const ids = board.entries.map((e) => e.userId)
    expect(ids.indexOf(a.user.id)).toBeLessThan(ids.indexOf(b.user.id))
    expect(ids).not.toContain(demo.user.id)
    expect(ids).not.toContain(idle.user.id) // no XP this week
    expect(ids.some((id) => id.startsWith('rival'))).toBe(false)
    expect(board.entries.filter((e) => e.isMe).map((e) => e.userId)).toEqual([b.user.id])
    expect(board.entries.map((e) => e.rank)).toEqual(board.entries.map((_, i) => i + 1))
    // someone without XP still sees their own row
    expect((await idle.http.get('/api/leaderboard/weekly')).body.entries.find((e) => e.isMe)).toMatchObject({ xp: 0 })
    const demoBoard = (await demo.http.get('/api/leaderboard/weekly')).body.entries
    expect(demoBoard).toHaveLength(6)
    expect(demoBoard.find((e) => e.isMe).xp).toBeGreaterThan(0)
  })

  it('never takes over a real account that uses the demo address', async () => {
    const { pool } = await import('../src/db.js')
    await pool.query("UPDATE users SET is_demo = FALSE WHERE email = 'demo@habitflow.app'")
    expect((await api().post('/api/auth/demo', { lang: 'en' })).status).toBe(409)
    await pool.query("UPDATE users SET is_demo = TRUE WHERE email = 'demo@habitflow.app'")
  })
})
