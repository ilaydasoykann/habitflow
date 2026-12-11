// Mock backend. It speaks EXACTLY the REST contract (same methods, paths, JSON and error shapes) but stores
// data in localStorage, so the whole frontend works with no server. See API_CONTRACT.md.
import { shift, todayStr } from '../lib/dates'
import { ApiError } from './errors'
import {
  ACHIEVEMENTS, achievementProgress, activeHabits, applyCompletion, applyMood, applyUndo, buildCsv, buildHeatmap, buildInsights,
  buildMonthly, buildNotifications, buildOverview, buildWeekly, buildWrapped, decorateHabit, emptyState, goalProgress, indexLogs,
  levelFromXp, moodLinks, totalXp, XP_BASE,
} from './engine'
import { buildDemoState } from './seed'

const DEMO_EMAIL = 'demo@habitflow.app'
const memory = {}
const store = {
  get(k) {
    try {
      const v = localStorage.getItem(k)
      return v == null ? memory[k] ?? null : v
    } catch {
      return memory[k] ?? null
    }
  },
  set(k, v) {
    memory[k] = v
    try {
      localStorage.setItem(k, v)
    } catch {
      /* private mode: keep in memory */
    }
  },
  del(k) {
    delete memory[k]
    try {
      localStorage.removeItem(k)
    } catch {
      /* ignore */
    }
  },
}
const readJson = (k, fb) => {
  try {
    const v = store.get(k)
    return v ? JSON.parse(v) : fb
  } catch {
    return fb
  }
}
const users = () => readJson('hf_mock_users', [])
const saveUsers = (u) => store.set('hf_mock_users', JSON.stringify(u))
const loadState = (id) => ({ ...emptyState(), ...readJson(`hf_mock_state_${id}`, {}) })
const saveState = (id, s) => store.set(`hf_mock_state_${id}`, JSON.stringify(s))
const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
const hash = (p) => `mock$${btoa(unescape(encodeURIComponent(p)))}` // NOT real hashing — the real API uses bcrypt
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt, isDemo: !!u.isDemo, prefs: u.prefs })
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const DIFFS = ['easy', 'medium', 'hard']

function cleanHabit(body, existing) {
  const fields = {}
  const name = (body.name ?? existing?.name ?? '').toString().trim()
  if (name.length < 1 || name.length > 60) fields.name = 'Name must be 1–60 characters'
  const difficulty = body.difficulty ?? existing?.difficulty ?? 'medium'
  if (!DIFFS.includes(difficulty)) fields.difficulty = 'Must be easy, medium or hard'
  const schedule = body.schedule ?? existing?.schedule
  if (!Array.isArray(schedule) || !schedule.length || schedule.some((d) => !Number.isInteger(d) || d < 0 || d > 6))
    fields.schedule = 'Pick at least one weekday (0=Sun … 6=Sat)'
  const minutes = body.minutes ?? existing?.minutes ?? null
  if (minutes != null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 600)) fields.minutes = 'Minutes must be 1–600'
  if (Object.keys(fields).length) throw new ApiError(400, 'Validation failed', fields)
  return {
    name,
    icon: body.icon ?? existing?.icon ?? 'sparkles',
    color: body.color ?? existing?.color ?? '#16a37a',
    category: body.category ?? existing?.category ?? 'other',
    difficulty,
    schedule: [...new Set(schedule)].sort((a, b) => a - b),
    minutes,
  }
}

function cleanGoal(body, state, existing) {
  const fields = {}
  const title = (body.title ?? existing?.title ?? '').toString().trim()
  if (title.length < 2 || title.length > 80) fields.title = 'Title must be 2–80 characters'
  const type = body.type ?? existing?.type ?? 'completions'
  if (!['completions', 'streak'].includes(type)) fields.type = 'Must be completions or streak'
  const target = body.target ?? existing?.target
  if (!Number.isInteger(target) || target < 1 || target > 1000) fields.target = 'Target must be 1–1000'
  const habitId = body.habitId === undefined ? existing?.habitId ?? null : body.habitId
  if (type === 'streak' && !habitId) fields.habitId = 'A streak goal needs a habit'
  if (habitId && !state.habits.some((h) => h.id === habitId)) fields.habitId = 'Habit not found'
  const deadline = body.deadline === undefined ? existing?.deadline ?? null : body.deadline
  if (deadline && !DATE_RE.test(deadline)) fields.deadline = 'Use yyyy-MM-dd'
  if (Object.keys(fields).length) throw new ApiError(400, 'Validation failed', fields)
  return { title, type, target, habitId: habitId || null, deadline: deadline || null }
}

function decorateGoal(g, state, today) {
  const habit = g.habitId ? state.habits.find((h) => h.id === g.habitId) : null
  return { ...g, habitName: habit?.name ?? null, habitIcon: habit?.icon ?? null, ...goalProgress(g, state, today) }
}

function weeklyLeaderboard(state, user, today) {
  const from = shift(today, -6)
  const mine = state.xpTx.filter((t) => t.date >= from && t.date <= today).reduce((s, t) => s + t.amount, 0)
  const rivals = [['Elif', 410], ['Mert', 355], ['Deniz', 290], ['Ayşe', 230], ['Can', 150]].map(([name, xp], i) => ({ userId: `rival${i}`, name, xp, isMe: false }))
  const list = [...rivals, { userId: user.id, name: user.name, xp: mine, isMe: true }].sort((a, b) => b.xp - a.xp)
  return { from, to: today, entries: list.map((e, i) => ({ ...e, rank: i + 1 })) }
}

/* ------------------------------------------------------------------ routes */
// handler({ params, query, body, user, state, today, save }) → data. `save(newState)` persists changes.
const routes = []
const route = (method, path, handler, { auth = true } = {}) => {
  const keys = []
  const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$')
  routes.push({ method, re, keys, handler, auth })
}

route('POST', '/api/auth/register', ({ body }) => {
  const fields = {}
  const name = (body.name || '').trim()
  const email = (body.email || '').trim().toLowerCase()
  if (name.length < 2) fields.name = 'Name must be at least 2 characters'
  if (!EMAIL_RE.test(email)) fields.email = 'Enter a valid email'
  if ((body.password || '').length < 8) fields.password = 'Password must be at least 8 characters'
  if (Object.keys(fields).length) throw new ApiError(400, 'Validation failed', fields)
  const list = users()
  if (list.some((u) => u.email === email)) throw new ApiError(409, 'An account with this email already exists', { email: 'Already registered' })
  const user = { id: uid(), name, email, password: hash(body.password), createdAt: todayStr(), prefs: { lang: body.lang || 'en', onboarded: false } }
  saveUsers([...list, user])
  saveState(user.id, emptyState())
  return { token: `mock.${user.id}`, user: publicUser(user) }
}, { auth: false })

route('POST', '/api/auth/login', ({ body }) => {
  const email = (body.email || '').trim().toLowerCase()
  const user = users().find((u) => u.email === email)
  if (!user || user.password !== hash(body.password || '')) throw new ApiError(401, 'Incorrect email or password')
  return { token: `mock.${user.id}`, user: publicUser(user) }
}, { auth: false })

route('POST', '/api/auth/demo', ({ body }) => {
  const list = users()
  let user = list.find((u) => u.email === DEMO_EMAIL)
  const prefs = { lang: body.lang || 'en', onboarded: true }
  if (!user) {
    user = { id: 'demo-user', name: body.lang === 'tr' ? 'Demo Kullanıcı' : 'Demo User', email: DEMO_EMAIL, password: hash('demo-account'), createdAt: shift(todayStr(), -89), isDemo: true, prefs }
    saveUsers([...list, user])
  }
  saveState(user.id, buildDemoState(todayStr(), body.lang === 'tr' ? 'tr' : 'en'))
  return { token: `mock.${user.id}`, user: publicUser(user) }
}, { auth: false })

route('GET', '/api/auth/me', ({ user }) => publicUser(user))
route('PATCH', '/api/auth/me', ({ user, body }) => {
  const list = users()
  const i = list.findIndex((u) => u.id === user.id)
  const name = body.name == null ? user.name : String(body.name).trim()
  if (name.length < 2) throw new ApiError(400, 'Validation failed', { name: 'Name must be at least 2 characters' })
  list[i] = { ...user, name, prefs: { ...user.prefs, ...(body.prefs || {}) } }
  saveUsers(list)
  return publicUser(list[i])
})

route('GET', '/api/habits', ({ state, today }) => {
  const idx = indexLogs(state.logs)
  return { habits: activeHabits(state).map((h) => decorateHabit(h, idx, today)) }
})
route('POST', '/api/habits', ({ body, state, today, save }) => {
  const habit = { id: uid(), ...cleanHabit(body), startDate: today, archived: false, createdAt: today }
  save({ ...state, habits: [...state.habits, habit] })
  return decorateHabit(habit, indexLogs(state.logs), today)
})
route('PUT', '/api/habits/:id', ({ params, body, state, today, save }) => {
  const existing = state.habits.find((h) => h.id === params.id)
  if (!existing) throw new ApiError(404, 'Habit not found')
  const updated = { ...existing, ...cleanHabit(body, existing) }
  save({ ...state, habits: state.habits.map((h) => (h.id === existing.id ? updated : h)) })
  return decorateHabit(updated, indexLogs(state.logs), today)
})
route('DELETE', '/api/habits/:id', ({ params, state, save }) => {
  if (!state.habits.some((h) => h.id === params.id)) throw new ApiError(404, 'Habit not found')
  // Cascade: the habit's logs and XP transactions go with it.
  save({
    ...state,
    habits: state.habits.filter((h) => h.id !== params.id),
    logs: state.logs.filter((l) => l.habitId !== params.id),
    xpTx: state.xpTx.filter((t) => t.habitId !== params.id),
    goals: state.goals.filter((g) => g.habitId !== params.id),
  })
  return { deleted: true }
})
route('GET', '/api/habits/:id/logs', ({ params, query, state }) => {
  if (!state.habits.some((h) => h.id === params.id)) throw new ApiError(404, 'Habit not found')
  const from = query.from || '0000-00-00'
  const to = query.to || '9999-99-99'
  return { logs: state.logs.filter((l) => l.habitId === params.id && l.date >= from && l.date <= to) }
})
route('POST', '/api/habits/:id/logs', ({ params, body, state, today, save }) => {
  const r = applyCompletion(state, params.id, body.date || today, today)
  if (!r.reward.duplicate) save(r.state)
  return r.reward
})
route('DELETE', '/api/habits/:id/logs/:date', ({ params, state, today, save }) => {
  const r = applyUndo(state, params.id, params.date, today)
  save(r.state)
  return r.result
})
route('GET', '/api/logs', ({ query, state }) => {
  const from = query.from || '0000-00-00'
  const to = query.to || '9999-99-99'
  return { logs: state.logs.filter((l) => l.date >= from && l.date <= to) }
})

route('GET', '/api/analytics/overview', ({ state, today, user }) => buildOverview(state, today, user))
route('GET', '/api/analytics/weekly', ({ state, today }) => buildWeekly(state, today))
route('GET', '/api/analytics/monthly', ({ state, today }) => buildMonthly(state, today))
route('GET', '/api/analytics/heatmap', ({ state, today, query }) => buildHeatmap(state, query.from || shift(today, -118), query.to || today))
route('GET', '/api/analytics/insights', ({ state, today }) => buildInsights(state, today))
route('GET', '/api/analytics/export', ({ state, today, query }) => ({ __csv: buildCsv(state, query.from || '0000-00-00', query.to || today) }))

route('GET', '/api/moods', ({ query, state }) => {
  const from = query.from || '0000-00-00'
  const to = query.to || '9999-99-99'
  return { moods: state.moods.filter((m) => m.date >= from && m.date <= to) }
})
route('PUT', '/api/moods/:date', ({ params, body, state, today, save }) => {
  const r = applyMood(state, { ...body, date: params.date }, today)
  save(r.state)
  return { mood: r.mood, newAchievements: r.newAchievements }
})
route('GET', '/api/moods/links', ({ state, today }) => ({ links: moodLinks(state, today) }))

route('GET', '/api/goals', ({ state, today }) => ({ goals: state.goals.map((g) => decorateGoal(g, state, today)) }))
route('POST', '/api/goals', ({ body, state, today, save }) => {
  const goal = { id: uid(), ...cleanGoal(body, state), startDate: today }
  save({ ...state, goals: [...state.goals, goal] })
  return decorateGoal(goal, state, today)
})
route('PUT', '/api/goals/:id', ({ params, body, state, today, save }) => {
  const existing = state.goals.find((g) => g.id === params.id)
  if (!existing) throw new ApiError(404, 'Goal not found')
  const goal = { ...existing, ...cleanGoal(body, state, existing) }
  save({ ...state, goals: state.goals.map((g) => (g.id === goal.id ? goal : g)) })
  return decorateGoal(goal, state, today)
})
route('DELETE', '/api/goals/:id', ({ params, state, save }) => {
  if (!state.goals.some((g) => g.id === params.id)) throw new ApiError(404, 'Goal not found')
  save({ ...state, goals: state.goals.filter((g) => g.id !== params.id) })
  return { deleted: true }
})

route('GET', '/api/achievements', ({ state, today }) => {
  const p = achievementProgress(state, today)
  const have = new Map(state.achievements.map((a) => [a.key, a.unlockedAt]))
  return { achievements: ACHIEVEMENTS.map((a) => ({ key: a.key, icon: a.icon, target: a.target, progress: p[a.key], unlocked: have.has(a.key), unlockedAt: have.get(a.key) || null })) }
})
route('GET', '/api/xp/history', ({ state, query }) => {
  const habits = new Map(state.habits.map((h) => [h.id, h]))
  const items = state.xpTx
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, Number(query.limit) || 30)
    .map((t) => ({ ...t, habit: habits.get(t.habitId)?.name ?? null, icon: habits.get(t.habitId)?.icon ?? null }))
  const total = totalXp(state)
  return { total, level: levelFromXp(total), items, xpBase: XP_BASE }
})
route('GET', '/api/leaderboard/weekly', ({ state, user, today }) => weeklyLeaderboard(state, user, today))
route('GET', '/api/wrapped/weekly', ({ state, today }) => buildWrapped(state, today))
route('GET', '/api/notifications', ({ state, today }) => ({ notifications: buildNotifications(state, today) }))

/* --------------------------------------------------------------- transport */
const delay = (ms) => new Promise((r) => setTimeout(r, ms))

export async function mockRequest(method, path, { query = {}, body = {} } = {}) {
  await delay(70 + Math.random() * 90)
  const match = routes.find((r) => r.method === method && r.re.test(path))
  if (!match) throw new ApiError(404, `No route ${method} ${path}`)
  const m = path.match(match.re)
  const params = Object.fromEntries(match.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]))
  let user = null
  let state = null
  if (match.auth) {
    const token = store.get('hf_token') || ''
    const id = token.startsWith('mock.') ? token.slice(5) : null
    user = id ? users().find((u) => u.id === id) : null
    if (!user) throw new ApiError(401, 'Please sign in again')
    state = loadState(user.id)
  }
  const ctx = { params, query, body, user, state, today: todayStr(), save: (s) => user && saveState(user.id, s) }
  return match.handler(ctx)
}
