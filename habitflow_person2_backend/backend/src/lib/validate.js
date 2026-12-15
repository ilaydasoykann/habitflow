// Input validation shared by the routes. Messages match the frontend mock so the UI shows the same text.
import { ApiError } from './errors.js'

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const DIFFS = ['easy', 'medium', 'hard']
const CATEGORIES = ['health', 'fitness', 'learning', 'mindfulness', 'productivity', 'social', 'creative', 'other']
const COLOR_RE = /^#[0-9a-fA-F]{6}$/

/** A non-UUID id can never exist, so answer 404 instead of letting Postgres throw. */
export const assertId = (id, what = 'Resource') => {
  if (!UUID_RE.test(id || '')) throw new ApiError(404, `${what} not found`)
}

// "2026-02-31" matches the pattern but is not a real day: parse it and compare it back.
export const isRealDate = (s) => {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

/** Optional ?from=&to= query values. */
export function dateRange(q, today) {
  const fields = {}
  if (q.from && !isRealDate(q.from)) fields.from = 'Use yyyy-MM-dd'
  if (q.to && !isRealDate(q.to)) fields.to = 'Use yyyy-MM-dd'
  if (Object.keys(fields).length) throw new ApiError(400, 'Validation failed', fields)
  return { from: q.from || '0001-01-01', to: q.to || today }
}

export function cleanHabit(body, existing) {
  const fields = {}
  const name = (body.name ?? existing?.name ?? '').toString().trim()
  if (name.length < 1 || name.length > 60) fields.name = 'Name must be 1–60 characters'
  const difficulty = body.difficulty ?? existing?.difficulty ?? 'medium'
  if (!DIFFS.includes(difficulty)) fields.difficulty = 'Must be easy, medium or hard'
  const schedule = body.schedule ?? existing?.schedule
  if (!Array.isArray(schedule) || !schedule.length || schedule.some((d) => !Number.isInteger(d) || d < 0 || d > 6))
    fields.schedule = 'Pick at least one weekday (0=Sun … 6=Sat)'
  const minutes = body.minutes === undefined ? existing?.minutes ?? null : body.minutes
  if (minutes != null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 600)) fields.minutes = 'Minutes must be 1–600'
  const category = body.category ?? existing?.category ?? 'other'
  if (!CATEGORIES.includes(category)) fields.category = 'Unknown category'
  const color = body.color ?? existing?.color ?? '#16a37a'
  if (!COLOR_RE.test(color)) fields.color = 'Use a hex colour like #16a37a'
  const icon = body.icon ?? existing?.icon ?? 'sparkles'
  if (typeof icon !== 'string' || icon.length < 1 || icon.length > 40) fields.icon = 'Invalid icon'
  if (Object.keys(fields).length) throw new ApiError(400, 'Validation failed', fields)
  return { name, icon, color, category, difficulty, schedule: [...new Set(schedule)].sort((a, b) => a - b), minutes }
}

export function cleanGoal(body, habitsById, existing) {
  const fields = {}
  const title = (body.title ?? existing?.title ?? '').toString().trim()
  if (title.length < 2 || title.length > 80) fields.title = 'Title must be 2–80 characters'
  const type = body.type ?? existing?.type ?? 'completions'
  if (!['completions', 'streak'].includes(type)) fields.type = 'Must be completions or streak'
  const target = body.target ?? existing?.target
  if (!Number.isInteger(target) || target < 1 || target > 1000) fields.target = 'Target must be 1–1000'
  const habitId = body.habitId === undefined ? existing?.habitId ?? null : body.habitId
  if (type === 'streak' && !habitId) fields.habitId = 'A streak goal needs a habit'
  if (habitId && (!UUID_RE.test(habitId) || !habitsById.has(habitId))) fields.habitId = 'Habit not found'
  const deadline = body.deadline === undefined ? existing?.deadline ?? null : body.deadline
  if (deadline && !isRealDate(deadline)) fields.deadline = 'Use yyyy-MM-dd'
  if (Object.keys(fields).length) throw new ApiError(400, 'Validation failed', fields)
  return { title, type, target, habitId: habitId || null, deadline: deadline || null }
}
