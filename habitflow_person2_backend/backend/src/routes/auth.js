import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query } from '../db.js'
import { ApiError } from '../lib/errors.js'
import { EMAIL_RE } from '../lib/validate.js'
import { requireAuth, signToken } from '../middleware/auth.js'

const router = Router()
const DEMO_EMAIL = 'demo@habitflow.app'
// Compared against when the email does not exist, so a wrong email and a wrong password take the same time.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10)

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.created_at, isDemo: u.is_demo, prefs: u.prefs })

router.post('/register', async (req, res) => {
  const body = req.body || {}
  const fields = {}
  const name = String(body.name || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  const password = String(body.password || '')
  if (name.length < 2 || name.length > 80) fields.name = 'Name must be at least 2 characters'
  if (!EMAIL_RE.test(email) || email.length > 160) fields.email = 'Enter a valid email'
  if (password.length < 8) fields.password = 'Password must be at least 8 characters'
  else if (password.length > 72) fields.password = 'Password must be at most 72 characters' // bcrypt only reads 72 bytes
  if (Object.keys(fields).length) throw new ApiError(400, 'Validation failed', fields)

  const hash = await bcrypt.hash(password, 10)
  const prefs = { lang: body.lang === 'tr' ? 'tr' : 'en', onboarded: false }
  // ON CONFLICT makes the "email already used" check atomic (no race between two sign-ups).
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, prefs, created_at) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (email) DO NOTHING RETURNING *`,
    [name, email, hash, prefs, req.today],
  )
  if (!rows[0]) throw new ApiError(409, 'An account with this email already exists', { email: 'Already registered' })
  res.status(201).json({ token: signToken(rows[0].id), user: publicUser(rows[0]) })
})

router.post('/login', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase()
  const password = String(req.body?.password || '')
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email])
  const ok = await bcrypt.compare(password, rows[0]?.password_hash || DUMMY_HASH)
  if (!rows[0] || !ok) throw new ApiError(401, 'Incorrect email or password')
  res.json({ token: signToken(rows[0].id), user: publicUser(rows[0]) })
})

// TODO(Person 3): replace this stub with the real 90-day seeded demo (see frontend/src/services/seed.js).
// For now it signs in the shared demo user with an empty account, so the "Try the live demo" button works.
router.post('/demo', async (req, res) => {
  const lang = req.body?.lang === 'tr' ? 'tr' : 'en'
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, prefs, is_demo, created_at)
     VALUES ($1, $2, $3, $4, TRUE, $5)
     ON CONFLICT (email) DO UPDATE SET prefs = users.prefs || $4::jsonb
     RETURNING *`,
    [lang === 'tr' ? 'Demo Kullanıcı' : 'Demo User', DEMO_EMAIL, bcrypt.hashSync(`demo-${Math.random()}`, 10), { lang, onboarded: true }, req.today],
  )
  res.json({ token: signToken(rows[0].id), user: publicUser(rows[0]) })
})

router.get('/me', requireAuth, (req, res) => res.json(publicUser(req.user)))

router.patch('/me', requireAuth, async (req, res) => {
  const body = req.body || {}
  const name = body.name == null ? req.user.name : String(body.name).trim()
  if (name.length < 2 || name.length > 80) throw new ApiError(400, 'Validation failed', { name: 'Name must be at least 2 characters' })
  if (body.prefs != null && (typeof body.prefs !== 'object' || Array.isArray(body.prefs)))
    throw new ApiError(400, 'Validation failed', { prefs: 'prefs must be an object' })
  // `prefs || $2` MERGES the new keys into the stored JSON instead of replacing it.
  const { rows } = await query('UPDATE users SET name = $1, prefs = prefs || $2::jsonb WHERE id = $3 RETURNING *', [name, body.prefs || {}, req.user.id])
  res.json(publicUser(rows[0]))
})

export default router
