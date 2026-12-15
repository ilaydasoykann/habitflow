import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { api, app, closeDb, day, habitBody, newUser, resetDb, TODAY } from './helpers.js'

beforeAll(resetDb)
afterAll(closeDb)

describe('goals', () => {
  it('CRUD with progress', async () => {
    const { http } = await newUser()
    const h = (await http.post('/api/habits', habitBody())).body
    const g = await http.post('/api/goals', { title: 'Read 4 times', type: 'completions', target: 4, habitId: h.id })
    expect(g.status).toBe(201)
    expect(g.body).toMatchObject({ current: 0, percent: 0, reached: false, habitName: 'Read' })
    await http.post(`/api/habits/${h.id}/logs`, { date: TODAY })
    expect((await http.get('/api/goals')).body.goals[0]).toMatchObject({ current: 1, percent: 25 })
    const u = await http.put(`/api/goals/${g.body.id}`, { target: 1 })
    expect(u.body).toMatchObject({ target: 1, percent: 100, reached: true })
    expect((await http.del(`/api/goals/${g.body.id}`)).body).toEqual({ deleted: true })
  })

  it('validates, and keeps goals private', async () => {
    const a = await newUser()
    const b = await newUser()
    const bad = await a.http.post('/api/goals', { title: 'x', type: 'streak', target: 0 })
    expect(bad.status).toBe(400)
    expect(Object.keys(bad.body.error.fields).sort()).toEqual(['habitId', 'target', 'title'])
    const g = (await a.http.post('/api/goals', { title: 'Keep going', type: 'completions', target: 3 })).body
    expect((await b.http.put(`/api/goals/${g.id}`, { target: 9 })).status).toBe(404)
    expect((await b.http.del(`/api/goals/${g.id}`)).status).toBe(404)
    // a goal cannot point at someone else's habit
    const h = (await a.http.post('/api/habits', habitBody())).body
    expect((await b.http.post('/api/goals', { title: 'Steal', type: 'streak', target: 3, habitId: h.id })).status).toBe(400)
  })
})

describe('moods', () => {
  it('upserts one entry per day and validates', async () => {
    const { http } = await newUser()
    expect((await http.put(`/api/moods/${TODAY}`, { mood: 4, energy: 3, note: 'ok' })).body.mood).toMatchObject({ mood: 4, energy: 3 })
    await http.put(`/api/moods/${TODAY}`, { mood: 5, energy: 5 })
    const list = (await http.get('/api/moods')).body.moods
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ date: TODAY, mood: 5, energy: 5, note: '' })
    expect((await http.put(`/api/moods/${TODAY}`, { mood: 9, energy: 0 })).status).toBe(400)
    expect((await http.put(`/api/moods/${day(1)}`, { mood: 3, energy: 3 })).status).toBe(400) // future
    expect((await http.put(`/api/moods/${day(-20)}`, { mood: 3, energy: 3 })).status).toBe(400) // older than 14 days
    expect((await http.put('/api/moods/not-a-date', { mood: 3, energy: 3 })).status).toBe(400)
  })

  it('unlocks Mood Explorer after 7 entries', async () => {
    const { http } = await newUser()
    let last
    for (let i = 0; i < 7; i++) last = await http.put(`/api/moods/${day(-i)}`, { mood: 3, energy: 3 })
    expect(last.body.newAchievements).toEqual(['mood_explorer'])
    const a = (await http.get('/api/achievements')).body.achievements
    expect(a).toHaveLength(6)
    expect(a.find((x) => x.key === 'mood_explorer')).toMatchObject({ unlocked: true, progress: 7 })
  })
})

describe('read endpoints', () => {
  it('overview reflects completions (dashboard numbers)', async () => {
    const { http } = await newUser()
    const h = (await http.post('/api/habits', habitBody())).body
    await http.post(`/api/habits/${h.id}/logs`, { date: TODAY })
    const o = (await http.get('/api/analytics/overview')).body
    expect(o).toMatchObject({ date: TODAY, xp: { total: 42, level: 1 }, today: { scheduled: 1, done: 1, rate: 100 } })
  })

  it('CSV export has a header and one row per completion, with escaping', async () => {
    const { http } = await newUser()
    const h = (await http.post('/api/habits', habitBody({ name: 'Read, "slowly"' }))).body
    await http.post(`/api/habits/${h.id}/logs`, { date: TODAY })
    const r = await http.get('/api/analytics/export')
    expect(r.status).toBe(200)
    expect(r.headers['content-type']).toMatch(/text\/csv/)
    expect(r.text.split('\n')).toEqual(['date,habit,category,difficulty,xp', `${TODAY},"Read, ""slowly""",learning,medium,42`])
  })

  it('notifications warn when a streak of 3+ is at risk today', async () => {
    const { token, http } = await newUser()
    const h = (await api(token, day(-3)).post('/api/habits', habitBody())).body
    for (const off of [-3, -2, -1]) await http.post(`/api/habits/${h.id}/logs`, { date: day(off) })
    const n = (await http.get('/api/notifications')).body.notifications
    expect(n.find((x) => x.type === 'streak_risk')).toMatchObject({ params: { habit: 'Read', streak: 3 } })
  })

  it('stub endpoints respond with the documented shape', async () => {
    const { http } = await newUser()
    for (const p of ['weekly', 'monthly', 'heatmap', 'insights']) expect((await http.get(`/api/analytics/${p}`)).status).toBe(200)
    expect((await http.get('/api/wrapped/weekly')).status).toBe(200)
    expect((await http.get('/api/moods/links')).body).toHaveProperty('links')
    const lb = (await http.get('/api/leaderboard/weekly')).body
    expect(lb.entries.find((e) => e.isMe)).toBeTruthy()
  })
})

describe('security', () => {
  it('sends helmet headers and hides Express', async () => {
    const r = await request(app).get('/health')
    expect(r.headers['x-content-type-options']).toBe('nosniff')
    expect(r.headers['x-powered-by']).toBeUndefined()
  })

  it('CORS allows the configured frontend and the X-Client-Date header only', async () => {
    const ok = await request(app).options('/api/habits').set('Origin', 'http://localhost:5173').set('Access-Control-Request-Method', 'GET').set('Access-Control-Request-Headers', 'authorization,x-client-date')
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173')
    expect(ok.headers['access-control-allow-headers'].toLowerCase()).toContain('x-client-date')
    const evil = await request(app).options('/api/habits').set('Origin', 'https://evil.example').set('Access-Control-Request-Method', 'GET')
    expect(evil.headers['access-control-allow-origin']).toBeUndefined()
  })

  it('SQL injection text is treated as data', async () => {
    const r = await api().post('/api/auth/login', { email: "' OR '1'='1", password: "' OR '1'='1" })
    expect(r.status).toBe(401)
    const { http } = await newUser("Robert'); DROP TABLE users;--")
    expect((await http.get('/api/auth/me')).body.name).toContain('DROP TABLE')
  })

  it('an oversized body is rejected', async () => {
    const r = await api().post('/api/auth/login', { email: 'a@b.co', password: 'x'.repeat(200_000) })
    expect(r.status).toBe(400)
  })
})
