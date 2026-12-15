import { readFileSync } from 'node:fs'
import request from 'supertest'
import { createApp } from '../src/app.js'
import { pool } from '../src/db.js'

export const app = createApp()
export const TODAY = '2026-12-14' // a Monday
export const day = (offset) => {
  const d = new Date(`${TODAY}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + offset)
  return d.toISOString().slice(0, 10)
}

export async function resetDb() {
  await pool.query(readFileSync(new URL('../sql/reset.sql', import.meta.url), 'utf8'))
  await pool.query(readFileSync(new URL('../sql/schema.sql', import.meta.url), 'utf8'))
}

/** Supertest agent helpers: every call sends the fixed "today" header. */
export const api = (token, today = TODAY) => {
  const set = (r) => {
    r.set('X-Client-Date', today)
    if (token) r.set('Authorization', `Bearer ${token}`)
    return r
  }
  return {
    get: (p) => set(request(app).get(p)),
    post: (p, b) => set(request(app).post(p)).send(b),
    put: (p, b) => set(request(app).put(p)).send(b),
    patch: (p, b) => set(request(app).patch(p)).send(b),
    del: (p) => set(request(app).delete(p)),
  }
}

let n = 0
export async function newUser(name = 'Test User') {
  n += 1
  const res = await api().post('/api/auth/register', { name, email: `user${n}-${Date.now()}@example.com`, password: 'password123' })
  return { token: res.body.token, user: res.body.user, http: api(res.body.token) }
}

export const closeDb = () => pool.end()
export const habitBody = (over = {}) => ({ name: 'Read', icon: 'book', color: '#16a37a', category: 'learning', difficulty: 'medium', schedule: [0, 1, 2, 3, 4, 5, 6], minutes: 20, ...over })
