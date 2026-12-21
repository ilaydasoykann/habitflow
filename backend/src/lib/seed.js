// Builds the demo account: 90 days of realistic history, replayed through the SAME engine the app uses,
// so XP, streaks and badges in the demo are always consistent with the rules. Pure (no database access).
// Port of frontend/src/services/seed.js: the only difference is that ids are real UUIDs.
import { randomUUID } from 'node:crypto'
import { isScheduled, shift, weekdayOf } from './dates.js'
import { applyCompletion, applyMood, emptyState } from './engine.js'

// Seeded random generator: the same history every time, so the demo never looks broken by bad luck.
function mulberry32(a) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const DEMO_DAYS = 90
const ALL = [0, 1, 2, 3, 4, 5, 6]
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))

const TEXT = {
  en: {
    run: 'Morning run',
    read: 'Read 20 pages',
    water: 'Drink 2L water',
    study: 'Deep study session',
    meditate: 'Meditate 10 min',
    g1: '24 runs this season',
    g2: '45-day water streak',
    g3: '40 deep study sessions',
  },
  tr: {
    run: 'Sabah koşusu',
    read: '20 sayfa kitap oku',
    water: '2 litre su iç',
    study: 'Derin çalışma seansı',
    meditate: '10 dk meditasyon',
    g1: 'Bu sezon 24 koşu',
    g2: '45 günlük su serisi',
    g3: '40 derin çalışma seansı',
  },
}

export function buildDemoState(today, lang = 'en') {
  const L = TEXT[lang] || TEXT.en
  const rnd = mulberry32(20261212)
  const start = shift(today, -(DEMO_DAYS - 1))
  const mk = (key, icon, color, category, difficulty, schedule, minutes) => ({
    id: randomUUID(), key, name: L[key], icon, color, category, difficulty, schedule, minutes, startDate: start, archived: false, createdAt: start,
  })
  const habits = [
    mk('run', 'footprints', '#16a37a', 'fitness', 'hard', [1, 3, 5, 0], 30),
    mk('read', 'book', '#3b82f6', 'learning', 'medium', ALL, 20),
    mk('water', 'droplet', '#14b8a6', 'health', 'easy', ALL, null),
    mk('study', 'code', '#8b5cf6', 'learning', 'hard', [1, 2, 3, 4, 5], 60),
    mk('meditate', 'brain', '#f59e0b', 'mindfulness', 'easy', ALL, 10),
  ]
  const idOf = Object.fromEntries(habits.map((h) => [h.key, h.id]))
  const base = { run: 0.74, read: 0.72, water: 0.8, study: 0.78, meditate: 0.55 }
  let state = { ...emptyState(), habits }

  for (let i = 0; i < DEMO_DAYS; i++) {
    const ds = shift(start, i)
    const progress = i / (DEMO_DAYS - 1)
    const isToday = ds === today
    const done = {}
    for (const h of habits) {
      if (!isScheduled(h, ds)) continue
      const { key } = h
      let doneIt
      if (key === 'water' && i >= 89 - 33) doneIt = true // a long streak → "Unstoppable" is unlocked
      else doneIt = rnd() < clamp(base[key] + 0.12 * progress - (key === 'study' && [0, 6].includes(weekdayOf(ds)) ? 0.2 : 0), 0.15, 0.95)
      if (isToday && ['read', 'study', 'run'].includes(key)) doneIt = false // leave work pending for the live demo
      done[key] = doneIt
      rnd() // keep the sequence stable
      if (doneIt) state = applyCompletion(state, h.id, ds, ds).state
    }
    if (!isToday && rnd() > 0.12) {
      const mood = clamp(Math.round(2.7 + (done.run ? 0.9 : 0) + (done.meditate ? 0.55 : 0) + (done.water ? 0.25 : 0) + (done.read ? 0.15 : 0) + (rnd() - 0.5) * 1.3), 1, 5)
      const energy = clamp(Math.round(2.6 + (done.run ? 0.8 : 0) + (done.water ? 0.3 : 0) + (done.meditate ? 0.2 : 0) - (done.study ? 0.2 : 0) + (rnd() - 0.5) * 1.3), 1, 5)
      state = applyMood(state, { date: ds, mood, energy, note: '' }, ds).state
    }
  }

  const goals = [
    { id: randomUUID(), title: L.g1, type: 'completions', habitId: idOf.run, target: 24, startDate: shift(today, -44), deadline: shift(today, 10) },
    { id: randomUUID(), title: L.g2, type: 'streak', habitId: idOf.water, target: 45, startDate: shift(today, -20), deadline: shift(today, 25) },
    { id: randomUUID(), title: L.g3, type: 'completions', habitId: idOf.study, target: 40, startDate: shift(today, -60), deadline: shift(today, 30) },
  ]
  return { ...state, goals }
}
