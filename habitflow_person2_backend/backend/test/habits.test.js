import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { api, closeDb, day, habitBody, newUser, resetDb, TODAY } from './helpers.js'

beforeAll(resetDb)
afterAll(closeDb)

describe('habits CRUD', () => {
  it('creates, lists, updates and deletes', async () => {
    const { http } = await newUser()
    const c = await http.post('/api/habits', habitBody({ name: 'Run', difficulty: 'hard', schedule: [1, 3, 5] }))
    expect(c.status).toBe(201)
    expect(c.body).toMatchObject({ name: 'Run', difficulty: 'hard', schedule: [1, 3, 5], startDate: TODAY, currentStreak: 0, xpIfDone: 62 })
    expect((await http.get('/api/habits')).body.habits).toHaveLength(1)
    const u = await http.put(`/api/habits/${c.body.id}`, { name: 'Run far', schedule: [1, 2] })
    expect(u.body).toMatchObject({ name: 'Run far', schedule: [1, 2], difficulty: 'hard' }) // partial update keeps the rest
    expect((await http.del(`/api/habits/${c.body.id}`)).body).toEqual({ deleted: true })
    expect((await http.get('/api/habits')).body.habits).toHaveLength(0)
  })

  it('validates every field', async () => {
    const { http } = await newUser()
    const r = await http.post('/api/habits', { name: '', difficulty: 'insane', schedule: [], minutes: 0, category: 'x', color: 'red' })
    expect(r.status).toBe(400)
    expect(Object.keys(r.body.error.fields).sort()).toEqual(['category', 'color', 'difficulty', 'minutes', 'name', 'schedule'])
  })

  it("never lets one user see or change another user's habit", async () => {
    const a = await newUser()
    const b = await newUser()
    const h = (await a.http.post('/api/habits', habitBody())).body
    expect((await b.http.get('/api/habits')).body.habits).toHaveLength(0)
    expect((await b.http.put(`/api/habits/${h.id}`, { name: 'Hacked' })).status).toBe(404)
    expect((await b.http.del(`/api/habits/${h.id}`)).status).toBe(404)
    expect((await b.http.post(`/api/habits/${h.id}/logs`, { date: TODAY })).status).toBe(404)
    expect((await a.http.get('/api/habits')).body.habits[0].name).toBe('Read')
  })

  it('a malformed id is a 404, not a server error', async () => {
    const { http } = await newUser()
    expect((await http.del('/api/habits/1; DROP TABLE users')).status).toBe(404)
    expect((await http.put('/api/habits/abc', habitBody())).status).toBe(404)
  })

  it('cascades: deleting a habit removes its logs, XP and goals', async () => {
    const { http } = await newUser()
    const h = (await http.post('/api/habits', habitBody())).body
    await http.post(`/api/habits/${h.id}/logs`, { date: TODAY })
    await http.post('/api/goals', { title: 'Read lots', type: 'completions', target: 5, habitId: h.id })
    await http.del(`/api/habits/${h.id}`)
    expect((await http.get('/api/logs')).body.logs).toHaveLength(0)
    expect((await http.get('/api/xp/history')).body.total).toBe(0)
    expect((await http.get('/api/goals')).body.goals).toHaveLength(0)
  })
})

describe('completions, XP and undo', () => {
  it('pays base + streak bonus and levels follow total XP', async () => {
    const { http } = await newUser()
    const h = (await http.post('/api/habits', habitBody({ difficulty: 'medium' }))).body // base 40
    const r1 = await http.post(`/api/habits/${h.id}/logs`, { date: TODAY })
    expect(r1.status).toBe(200)
    expect(r1.body).toMatchObject({ duplicate: false, base: 40, bonus: 2, xpGained: 42, streak: 1, totalXp: 42, level: 1 })
    expect(r1.body.newAchievements).toContain('first_step')
  })

  it('is idempotent: a second completion of the same day pays nothing', async () => {
    const { http } = await newUser()
    const h = (await http.post('/api/habits', habitBody())).body
    await http.post(`/api/habits/${h.id}/logs`, { date: TODAY })
    const again = await http.post(`/api/habits/${h.id}/logs`, { date: TODAY })
    expect(again.body).toMatchObject({ duplicate: true, xpGained: 0 })
    expect((await http.get('/api/xp/history')).body.total).toBe(42)
  })

  it('two simultaneous taps pay only once', async () => {
    const { http } = await newUser()
    const h = (await http.post('/api/habits', habitBody())).body
    const rs = await Promise.all([1, 2, 3].map(() => http.post(`/api/habits/${h.id}/logs`, { date: TODAY })))
    expect(rs.every((r) => r.status === 200)).toBe(true)
    expect(rs.filter((r) => !r.body.duplicate)).toHaveLength(1)
    expect((await http.get('/api/xp/history')).body.total).toBe(42)
  })

  it('undo removes the XP, so complete → undo → complete cannot farm XP', async () => {
    const { http } = await newUser()
    const h = (await http.post('/api/habits', habitBody())).body
    await http.post(`/api/habits/${h.id}/logs`, { date: TODAY })
    const u = await http.del(`/api/habits/${h.id}/logs/${TODAY}`)
    expect(u.body).toMatchObject({ removed: true, xpRemoved: 42, totalXp: 0 })
    await http.post(`/api/habits/${h.id}/logs`, { date: TODAY })
    expect((await http.get('/api/xp/history')).body.total).toBe(42)
    await http.del(`/api/habits/${h.id}/logs/${TODAY}`)
    expect((await http.del(`/api/habits/${h.id}/logs/${TODAY}`)).status).toBe(404) // already undone: nothing to undo
  })

  it('builds a streak over 7 days, grows the bonus, and unlocks On Fire', async () => {
    const { token, http } = await newUser()
    // the habit "starts" 6 days ago: create it while pretending today is day(-6)
    const h = (await api(token, day(-6)).post('/api/habits', habitBody({ difficulty: 'easy' }))).body // base 20
    let last
    for (let off = -6; off <= 0; off++) last = await http.post(`/api/habits/${h.id}/logs`, { date: day(off) })
    // 7th day: streak 7 → bonus 14 → 34 XP
    expect(last.body).toMatchObject({ streak: 7, bonus: 14, xpGained: 34 })
    expect(last.body.newAchievements).toContain('on_fire')
    const list = (await http.get('/api/habits')).body.habits[0]
    expect(list).toMatchObject({ currentStreak: 7, longestStreak: 7, doneToday: true })
  })

  it('a missed scheduled day breaks the streak', async () => {
    const { token, http } = await newUser()
    const h = (await api(token, day(-4)).post('/api/habits', habitBody())).body
    await http.post(`/api/habits/${h.id}/logs`, { date: day(-4) })
    await http.post(`/api/habits/${h.id}/logs`, { date: day(-3) })
    // day(-2) and day(-1) skipped
    await http.post(`/api/habits/${h.id}/logs`, { date: TODAY })
    const r = (await http.get('/api/habits')).body.habits[0]
    expect(r.currentStreak).toBe(1)
    expect(r.longestStreak).toBe(2)
  })

  it('rejects future dates, dates older than 7 days, dates before the habit started and bad formats', async () => {
    const { http } = await newUser()
    const h = (await http.post('/api/habits', habitBody())).body
    expect((await http.post(`/api/habits/${h.id}/logs`, { date: day(1) })).status).toBe(400)
    expect((await http.post(`/api/habits/${h.id}/logs`, { date: day(-1) })).status).toBe(400) // before startDate (= today)
    expect((await http.post(`/api/habits/${h.id}/logs`, { date: day(-30) })).status).toBe(400)
    expect((await http.post(`/api/habits/${h.id}/logs`, { date: '2026-02-31' })).status).toBe(400)
    expect((await http.post(`/api/habits/${h.id}/logs`, { date: 'tomorrow' })).status).toBe(400)
  })

  it('lists logs by range', async () => {
    const { http } = await newUser()
    const h = (await http.post('/api/habits', habitBody())).body
    await http.post(`/api/habits/${h.id}/logs`, { date: TODAY })
    expect((await http.get(`/api/logs?from=${TODAY}&to=${TODAY}`)).body.logs).toEqual([{ habitId: h.id, date: TODAY }])
    expect((await http.get(`/api/habits/${h.id}/logs`)).body.logs).toHaveLength(1)
    expect((await http.get('/api/logs?from=bad')).status).toBe(400)
  })
})
