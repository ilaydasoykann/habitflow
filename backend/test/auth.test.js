import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import jwt from 'jsonwebtoken'
import { api, closeDb, newUser, resetDb } from './helpers.js'

beforeAll(resetDb)
afterAll(closeDb)

describe('auth', () => {
  it('registers, never returns the password, and stores a bcrypt hash', async () => {
    const r = await api().post('/api/auth/register', { name: 'Ada', email: 'Ada@Example.com', password: 'password123' })
    expect(r.status).toBe(201)
    expect(r.body.user.email).toBe('ada@example.com') // lower-cased
    expect(JSON.stringify(r.body)).not.toContain('password')
    const { pool } = await import('../src/db.js')
    const { rows } = await pool.query("SELECT password_hash FROM users WHERE email = 'ada@example.com'")
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/)
  })

  it('validates input with field messages', async () => {
    const r = await api().post('/api/auth/register', { name: 'A', email: 'nope', password: 'short' })
    expect(r.status).toBe(400)
    expect(r.body.error.code).toBe('VALIDATION_ERROR')
    expect(Object.keys(r.body.error.fields).sort()).toEqual(['email', 'name', 'password'])
  })

  it('rejects a duplicate email with 409', async () => {
    const r = await api().post('/api/auth/register', { name: 'Ada 2', email: 'ada@example.com', password: 'password123' })
    expect(r.status).toBe(409)
    expect(r.body.error.fields.email).toBeTruthy()
  })

  it('logs in, and gives the same 401 for a wrong password and an unknown email', async () => {
    const ok = await api().post('/api/auth/login', { email: 'ada@example.com', password: 'password123' })
    expect(ok.status).toBe(200)
    expect(ok.body.token).toBeTruthy()
    const bad = await api().post('/api/auth/login', { email: 'ada@example.com', password: 'wrongpass1' })
    const none = await api().post('/api/auth/login', { email: 'ghost@example.com', password: 'password123' })
    expect(bad.status).toBe(401)
    expect(none.status).toBe(401)
    expect(bad.body.error.message).toBe(none.body.error.message)
  })

  it('protects routes: missing, garbage and tampered tokens give 401', async () => {
    expect((await api().get('/api/habits')).status).toBe(401)
    expect((await api('garbage').get('/api/habits')).status).toBe(401)
    const forged = jwt.sign({ sub: '00000000-0000-0000-0000-000000000000' }, 'another-secret-another-secret')
    expect((await api(forged).get('/api/habits')).status).toBe(401)
  })

  it('GET /me returns the user and PATCH /me merges prefs', async () => {
    const { http } = await newUser('Pat')
    expect((await http.get('/api/auth/me')).body.name).toBe('Pat')
    await http.patch('/api/auth/me', { prefs: { lang: 'tr' } })
    const r = await http.patch('/api/auth/me', { prefs: { onboarded: true } })
    expect(r.body.prefs).toEqual({ lang: 'tr', onboarded: true }) // merged, not replaced
    expect((await http.patch('/api/auth/me', { name: 'x' })).status).toBe(400)
  })

  it('the demo endpoint signs the demo user in', async () => {
    const r = await api().post('/api/auth/demo', { lang: 'en' })
    expect(r.status).toBe(200)
    expect(r.body.user.isDemo).toBe(true)
  })

  it('answers unknown routes and bad JSON in the standard error shape', async () => {
    const { http } = await newUser()
    expect((await http.get('/api/nope')).body.error.code).toBe('NOT_FOUND')
    const { default: request } = await import('supertest')
    const { app } = await import('./helpers.js')
    const bad = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{oops')
    expect(bad.status).toBe(400)
    expect(bad.body.error.message).toMatch(/JSON/)
  })
})
