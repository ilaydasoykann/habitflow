// HabitFlow rule engine — PURE functions (no I/O). The mock API runs on top of this file and
// ALGORITHMS.md documents every rule here so the backend can re-implement them 1:1.
import { diffDays, isScheduled, shift, weekStartOf, weekdayOf } from './dates.js'
import { ApiError } from './errors.js'

export const XP_BASE = { easy: 20, medium: 40, hard: 60 }
export const XP_PER_LEVEL = 250
export const BACKFILL_DAYS = 7
export const streakBonus = (streak) => Math.min(streak * 2, 30)
export const levelFromXp = (xp) => Math.floor(Math.max(xp, 0) / XP_PER_LEVEL) + 1
export const levelProgress = (xp) => {
  const x = Math.max(xp, 0)
  return { level: levelFromXp(x), into: x % XP_PER_LEVEL, needed: XP_PER_LEVEL }
}

export const ACHIEVEMENTS = [
  { key: 'first_step', icon: 'footprints', target: 1 },
  { key: 'on_fire', icon: 'flame', target: 7 },
  { key: 'unstoppable', icon: 'zap', target: 30 },
  { key: 'habit_master', icon: 'crown', target: 100 },
  { key: 'perfectionist', icon: 'gem', target: 100 },
  { key: 'mood_explorer', icon: 'smile', target: 7 },
]

export const emptyState = () => ({ habits: [], logs: [], moods: [], goals: [], xpTx: [], achievements: [] })
export const activeHabits = (s) => s.habits.filter((h) => !h.archived)
export const totalXp = (s) => s.xpTx.reduce((sum, t) => sum + t.amount, 0)

export function indexLogs(logs) {
  const m = new Map()
  for (const l of logs) {
    if (!m.has(l.habitId)) m.set(l.habitId, new Set())
    m.get(l.habitId).add(l.date)
  }
  return m
}

const pct = (d, s) => (s ? Math.round((100 * d) / s) : null)
const r1 = (n) => Math.round(n * 10) / 10

/* ------------------------------------------------------------------ streaks */

/**
 * Current streak: walk backwards from `ref` over the habit's SCHEDULED days only.
 * Unscheduled days never break a streak. A scheduled `ref` day that is not done yet is skipped
 * (you still have today to do it); any earlier scheduled day that was missed ends the streak.
 */
export function currentStreak(habit, set, ref) {
  let streak = 0
  let ds = ref
  for (let i = 0; i < 800; i++) {
    if (ds < habit.startDate) break
    if (isScheduled(habit, ds)) {
      if (set && set.has(ds)) streak++
      else if (ds !== ref) break
    }
    ds = shift(ds, -1)
  }
  return streak
}

/** Longest run of consecutive scheduled days that were completed, since the habit started. */
export function longestStreak(habit, set, today) {
  let best = 0
  let run = 0
  for (let ds = habit.startDate; ds <= today; ds = shift(ds, 1)) {
    if (!isScheduled(habit, ds)) continue
    if (set && set.has(ds)) {
      run++
      if (run > best) best = run
    } else if (ds !== today) run = 0
  }
  return best
}

/* ------------------------------------------------------------ rates & ranges */

function rangeCounts(habits, idx, from, to) {
  let scheduled = 0
  let done = 0
  for (let ds = from; ds <= to; ds = shift(ds, 1)) {
    for (const h of habits) {
      if (isScheduled(h, ds)) {
        scheduled++
        if (idx.get(h.id)?.has(ds)) done++
      }
    }
  }
  return { scheduled, done }
}

export function rangeStats(habits, idx, from, to) {
  const { scheduled, done } = rangeCounts(habits, idx, from, to)
  return { scheduled, done, rate: pct(done, scheduled) }
}

export function dayStats(habits, idx, ds) {
  const { scheduled, done } = rangeCounts(habits, idx, ds, ds)
  return { date: ds, scheduled, done, rate: pct(done, scheduled) }
}

/** Best completion % among finished weeks (Mon–Sun) that had at least 5 scheduled slots. */
function bestWeekPct(state, idx, today) {
  const habits = activeHabits(state)
  let best = 0
  const ws0 = weekStartOf(today)
  for (let k = shift(ws0, 6) <= today ? 0 : 1; k <= 12; k++) {
    const ws = shift(ws0, -7 * k)
    const { scheduled, done } = rangeCounts(habits, idx, ws, shift(ws, 6))
    if (scheduled >= 5) best = Math.max(best, pct(done, scheduled))
  }
  return best
}

/* ------------------------------------------------------------- completions */

function assertWindow(state, habitId, date, today) {
  const habit = state.habits.find((h) => h.id === habitId)
  if (!habit) throw new ApiError(404, 'Habit not found')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new ApiError(400, 'Invalid date', { date: 'Use yyyy-MM-dd' })
  if (date > today) throw new ApiError(400, 'You cannot complete a future date', { date: 'Date is in the future' })
  if (date < shift(today, -BACKFILL_DAYS))
    throw new ApiError(400, `Only the last ${BACKFILL_DAYS} days can be edited`, { date: 'Date is too old' })
  if (date < habit.startDate) throw new ApiError(400, 'Date is before the habit started', { date: 'Before start date' })
  return habit
}

/**
 * Complete a habit on a date. Idempotent: one log per (habit, date); repeating the call awards no XP.
 * XP = base(difficulty) + min(streak * 2, 30), where streak is the streak INCLUDING this completion.
 */
export function applyCompletion(state, habitId, date, today) {
  const habit = assertWindow(state, habitId, date, today)
  const before = totalXp(state)
  if (state.logs.some((l) => l.habitId === habitId && l.date === date)) {
    const set = indexLogs(state.logs).get(habitId)
    return {
      state,
      reward: {
        duplicate: true,
        xpGained: 0,
        base: 0,
        bonus: 0,
        streak: currentStreak(habit, set, today),
        totalXp: before,
        level: levelFromXp(before),
        leveledUp: false,
        newAchievements: [],
      },
    }
  }
  const logs = [...state.logs, { habitId, date }]
  const streak = currentStreak(habit, indexLogs(logs).get(habitId), date)
  const base = XP_BASE[habit.difficulty] ?? XP_BASE.medium
  const bonus = streakBonus(streak)
  const tx = { id: `${habitId}:${date}`, habitId, date, base, bonus, amount: base + bonus }
  let next = { ...state, logs, xpTx: [...state.xpTx, tx] }
  const granted = grantAchievements(next, today)
  next = granted.state
  const after = totalXp(next)
  return {
    state: next,
    reward: {
      duplicate: false,
      xpGained: tx.amount,
      base,
      bonus,
      streak,
      totalXp: after,
      level: levelFromXp(after),
      leveledUp: levelFromXp(after) > levelFromXp(before),
      newAchievements: granted.newKeys,
    },
  }
}

/** Undo a completion. Removes the log AND its XP transaction, so completing again can never double-pay. */
export function applyUndo(state, habitId, date, today) {
  assertWindow(state, habitId, date, today)
  if (!state.logs.some((l) => l.habitId === habitId && l.date === date)) throw new ApiError(404, 'No completion found for that date')
  const tx = state.xpTx.find((t) => t.id === `${habitId}:${date}`)
  const next = {
    ...state,
    logs: state.logs.filter((l) => !(l.habitId === habitId && l.date === date)),
    xpTx: state.xpTx.filter((t) => t.id !== `${habitId}:${date}`),
  }
  const xp = totalXp(next)
  return { state: next, result: { removed: true, xpRemoved: tx ? tx.amount : 0, totalXp: xp, level: levelFromXp(xp) } }
}

/* ------------------------------------------------------------------- moods */

export function applyMood(state, entry, today) {
  const { date, mood, energy } = entry
  const fields = {}
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) fields.date = 'Use yyyy-MM-dd'
  if (!Number.isInteger(mood) || mood < 1 || mood > 5) fields.mood = 'Must be 1–5'
  if (!Number.isInteger(energy) || energy < 1 || energy > 5) fields.energy = 'Must be 1–5'
  if (entry.note && String(entry.note).length > 280) fields.note = 'Max 280 characters'
  if (Object.keys(fields).length) throw new ApiError(400, 'Invalid mood entry', fields)
  if (date > today) throw new ApiError(400, 'You cannot log a future date', { date: 'Date is in the future' })
  if (date < shift(today, -14)) throw new ApiError(400, 'Only the last 14 days can be edited', { date: 'Date is too old' })
  const saved = { date, mood, energy, note: (entry.note || '').trim() }
  const moods = [...state.moods.filter((m) => m.date !== date), saved].sort((a, b) => (a.date < b.date ? -1 : 1))
  const granted = grantAchievements({ ...state, moods }, today)
  return { state: granted.state, mood: saved, newAchievements: granted.newKeys }
}

/* ------------------------------------------------------------ achievements */

function bestCurrentStreak(state, idx, today) {
  let best = 0
  for (const h of activeHabits(state)) best = Math.max(best, currentStreak(h, idx.get(h.id), today))
  return best
}

export function achievementProgress(state, today) {
  const idx = indexLogs(state.logs)
  const streak = bestCurrentStreak(state, idx, today)
  return {
    first_step: Math.min(state.logs.length, 1),
    on_fire: Math.min(streak, 7),
    unstoppable: Math.min(streak, 30),
    habit_master: Math.min(state.logs.length, 100),
    perfectionist: bestWeekPct(state, idx, today),
    mood_explorer: Math.min(state.moods.length, 7),
  }
}

export function grantAchievements(state, today) {
  const p = achievementProgress(state, today)
  const have = new Set(state.achievements.map((a) => a.key))
  const fresh = ACHIEVEMENTS.filter((a) => p[a.key] >= a.target && !have.has(a.key)).map((a) => a.key)
  if (!fresh.length) return { state, newKeys: [] }
  return {
    state: { ...state, achievements: [...state.achievements, ...fresh.map((key) => ({ key, unlockedAt: today }))] },
    newKeys: fresh,
  }
}

/* --------------------------------------------------------------------- goals */

export function goalProgress(goal, state, today) {
  const idx = indexLogs(state.logs)
  let current = 0
  if (goal.type === 'streak') {
    const h = state.habits.find((x) => x.id === goal.habitId)
    current = h ? currentStreak(h, idx.get(h.id), today) : 0
  } else {
    current = state.logs.filter((l) => (!goal.habitId || l.habitId === goal.habitId) && l.date >= goal.startDate).length
  }
  const percent = Math.min(100, Math.round((100 * current) / goal.target))
  return {
    current,
    percent,
    reached: current >= goal.target,
    daysLeft: goal.deadline ? diffDays(goal.deadline, today) : null,
  }
}

/* ----------------------------------------------------------- mood ↔ habits */

/**
 * For every habit: average mood on days it was done vs. days it was scheduled but skipped.
 * Needs at least 3 samples on each side. Sorted by the strongest effect first.
 */
export function moodLinks(state, today, days = 60) {
  const idx = indexLogs(state.logs)
  const from = shift(today, -(days - 1))
  const moods = state.moods.filter((m) => m.date >= from && m.date <= today)
  const avg = (arr, k) => arr.reduce((s, x) => s + x[k], 0) / arr.length
  const out = []
  for (const h of activeHabits(state)) {
    const set = idx.get(h.id)
    const withDone = []
    const without = []
    for (const m of moods) {
      if (!isScheduled(h, m.date)) continue
      ;(set && set.has(m.date) ? withDone : without).push(m)
    }
    if (withDone.length >= 3 && without.length >= 3) {
      out.push({
        habitId: h.id,
        habit: h.name,
        icon: h.icon,
        color: h.color,
        moodWith: r1(avg(withDone, 'mood')),
        moodWithout: r1(avg(without, 'mood')),
        moodDiff: r1(avg(withDone, 'mood') - avg(without, 'mood')),
        energyDiff: r1(avg(withDone, 'energy') - avg(without, 'energy')),
        nWith: withDone.length,
        nWithout: without.length,
      })
    }
  }
  return out.sort((a, b) => Math.abs(b.moodDiff) - Math.abs(a.moodDiff))
}

/* ------------------------------------------------------ decorated habit rows */

export function decorateHabit(h, idx, today) {
  const set = idx.get(h.id)
  const cs = currentStreak(h, set, today)
  const doneToday = !!(set && set.has(today))
  return {
    ...h,
    scheduledToday: isScheduled(h, today),
    doneToday,
    currentStreak: cs,
    longestStreak: longestStreak(h, set, today),
    rate30: rangeStats([h], idx, shift(today, -29), today).rate,
    totalCompletions: set ? set.size : 0,
    xpIfDone: (XP_BASE[h.difficulty] ?? 40) + streakBonus(doneToday ? cs : cs + 1),
  }
}

/* ----------------------------------------------------------------- insights */

/**
 * Rule-based Smart Insights. No AI API is used: every item is derived from the user's own history.
 * Items carry a `type` + `params`; the UI turns them into sentences (TR/EN).
 */
export function buildInsights(state, today) {
  const habits = activeHabits(state)
  const idx = indexLogs(state.logs)
  const insights = []
  const recs = []
  if (state.logs.length < 3) return { insights: [{ id: 'no_data', type: 'no_data', tone: 'info', params: {} }], recommendations: [] }

  // 1. Best / weakest habit over the last 30 days
  const per = habits
    .map((h) => ({ h, ...rangeStats([h], idx, shift(today, -29), today) }))
    .filter((r) => r.scheduled >= 4)
    .sort((a, b) => b.rate - a.rate)
  if (per.length) {
    const best = per[0]
    insights.push({ type: 'best_habit', tone: 'good', params: { habit: best.h.name, icon: best.h.icon, rate: best.rate } })
  }
  if (per.length >= 2) {
    const worst = per[per.length - 1]
    if (worst.rate < 75) {
      insights.push({ type: 'weakest_habit', tone: 'warn', params: { habit: worst.h.name, icon: worst.h.icon, rate: worst.rate } })
      if (worst.rate < 55) recs.push({ type: 'rec_lighten', params: { habit: worst.h.name } })
    }
  }

  // 2. Best / worst weekday over the last 8 weeks
  const byDay = Array.from({ length: 7 }, () => ({ s: 0, d: 0 }))
  for (let ds = shift(today, -55); ds <= today; ds = shift(ds, 1)) {
    const st = dayStats(habits, idx, ds)
    byDay[weekdayOf(ds)].s += st.scheduled
    byDay[weekdayOf(ds)].d += st.done
  }
  const days = byDay.map((x, day) => ({ day, rate: pct(x.d, x.s), s: x.s })).filter((x) => x.s >= 3)
  if (days.length >= 3) {
    days.sort((a, b) => b.rate - a.rate)
    const bestD = days[0]
    const worstD = days[days.length - 1]
    if (bestD.rate - worstD.rate >= 12) {
      insights.push({ type: 'best_weekday', tone: 'good', params: { day: bestD.day, rate: bestD.rate } })
      insights.push({ type: 'worst_weekday', tone: 'warn', params: { day: worstD.day, rate: worstD.rate } })
      recs.push({ type: 'rec_hard_on_best_day', params: { day: bestD.day, worstDay: worstD.day } })
    }
  }

  // 3. Week-over-week change (percentage points)
  const cur = rangeStats(habits, idx, shift(today, -6), today)
  const prev = rangeStats(habits, idx, shift(today, -13), shift(today, -7))
  if (cur.scheduled && prev.scheduled) {
    const delta = cur.rate - prev.rate
    insights.push({ type: 'week_delta', tone: delta >= 0 ? 'good' : 'warn', params: { delta, current: cur.rate, previous: prev.rate } })
  }

  // 4. Mood links
  const links = moodLinks(state, today).filter((l) => Math.abs(l.moodDiff) >= 0.4)
  for (const l of links.slice(0, 2)) {
    insights.push({
      type: 'mood_link',
      tone: l.moodDiff > 0 ? 'good' : 'warn',
      params: { habit: l.habit, icon: l.icon, diff: l.moodDiff, with: l.moodWith, without: l.moodWithout },
    })
  }
  const topPositive = links.find((l) => l.moodDiff > 0)
  if (topPositive) recs.push({ type: 'rec_mood', params: { habit: topPositive.habit } })

  // 5. Streak milestones that are within reach
  for (const h of habits) {
    const s = currentStreak(h, idx.get(h.id), today)
    const target = s >= 3 && s < 7 ? 7 : s >= 7 && s < 30 && 30 - s <= 5 ? 30 : null
    if (target) insights.push({ type: 'streak_milestone', tone: 'info', params: { habit: h.name, icon: h.icon, streak: s, target, left: target - s } })
  }

  // 6. Goals that are almost there
  for (const g of state.goals) {
    const p = goalProgress(g, state, today)
    if (p.percent >= 80 && !p.reached) insights.push({ type: 'goal_close', tone: 'good', params: { goal: g.title, percent: p.percent } })
  }

  if (!recs.length) recs.push({ type: 'rec_keep_going', params: {} })
  return {
    insights: insights.map((x, i) => ({ id: `${x.type}-${i}`, ...x })),
    recommendations: recs.map((x, i) => ({ id: `${x.type}-${i}`, ...x })),
  }
}

/* ------------------------------------------------------ analytics payloads */

export function buildOverview(state, today, user) {
  const habits = activeHabits(state)
  const idx = indexLogs(state.logs)
  const rows = habits.map((h) => decorateHabit(h, idx, today))
  const todayRows = rows.filter((r) => r.scheduledToday)
  const xp = totalXp(state)
  const week = rangeStats(habits, idx, shift(today, -6), today)
  const prevWeek = rangeStats(habits, idx, shift(today, -13), shift(today, -7))
  const best = rows.slice().sort((a, b) => b.currentStreak - a.currentStreak)[0]
  const { insights } = buildInsights(state, today)
  return {
    date: today,
    user: { id: user.id, name: user.name },
    xp: { total: xp, ...levelProgress(xp) },
    today: {
      scheduled: todayRows.length,
      done: todayRows.filter((r) => r.doneToday).length,
      rate: pct(todayRows.filter((r) => r.doneToday).length, todayRows.length),
    },
    week: { rate: week.rate, previousRate: prevWeek.rate },
    bestStreak: best && best.currentStreak > 0 ? { habit: best.name, icon: best.icon, streak: best.currentStreak } : null,
    mood: state.moods.find((m) => m.date === today) || null,
    habits: rows,
    insights: insights.slice(0, 3),
    totals: { completions: state.logs.length, habits: habits.length },
  }
}

export function buildWeekly(state, today) {
  const habits = activeHabits(state)
  const idx = indexLogs(state.logs)
  const from = shift(today, -6)
  const days = []
  for (let i = 0; i < 7; i++) days.push(dayStats(habits, idx, shift(from, i)))
  const sum = rangeStats(habits, idx, from, today)
  const prev = rangeStats(habits, idx, shift(today, -13), shift(today, -7))
  return {
    from,
    to: today,
    days,
    summary: { ...sum, previousRate: prev.rate, delta: sum.rate != null && prev.rate != null ? sum.rate - prev.rate : null },
    habits: habits.map((h) => ({ habitId: h.id, name: h.name, icon: h.icon, color: h.color, ...rangeStats([h], idx, from, today) })),
  }
}

export function buildMonthly(state, today) {
  const habits = activeHabits(state)
  const idx = indexLogs(state.logs)
  const from = shift(today, -29)
  const days = []
  for (let i = 0; i < 30; i++) days.push(dayStats(habits, idx, shift(from, i)))
  const sum = rangeStats(habits, idx, from, today)
  const byDay = Array.from({ length: 7 }, () => ({ s: 0, d: 0 }))
  for (const d of days) {
    byDay[weekdayOf(d.date)].s += d.scheduled
    byDay[weekdayOf(d.date)].d += d.done
  }
  return {
    from,
    to: today,
    days,
    summary: { ...sum, activeDays: days.filter((d) => d.done > 0).length },
    habits: habits.map((h) => ({ habitId: h.id, name: h.name, icon: h.icon, color: h.color, ...rangeStats([h], idx, from, today) })),
    weekdays: byDay.map((x, day) => ({ day, rate: pct(x.d, x.s), scheduled: x.s, done: x.d })),
  }
}

export function buildHeatmap(state, from, to) {
  const habits = activeHabits(state)
  const idx = indexLogs(state.logs)
  const days = []
  for (let ds = from; ds <= to; ds = shift(ds, 1)) days.push(dayStats(habits, idx, ds))
  return { from, to, days }
}

export function buildWrapped(state, today) {
  const habits = activeHabits(state)
  const idx = indexLogs(state.logs)
  const from = shift(today, -6)
  const sum = rangeStats(habits, idx, from, today)
  const days = []
  for (let i = 0; i < 7; i++) days.push(dayStats(habits, idx, shift(from, i)))
  const bestDay = days.slice().sort((a, b) => b.done - a.done || (b.rate ?? 0) - (a.rate ?? 0))[0]
  const counts = habits
    .map((h) => ({ h, n: [...(idx.get(h.id) || [])].filter((d) => d >= from && d <= today).length }))
    .sort((a, b) => b.n - a.n)
  const top = counts[0] && counts[0].n > 0 ? counts[0] : null
  const streaks = habits.map((h) => ({ h, s: currentStreak(h, idx.get(h.id), today) })).sort((a, b) => b.s - a.s)
  const xpWeek = state.xpTx.filter((t) => t.date >= from && t.date <= today).reduce((s, t) => s + t.amount, 0)
  const moods = state.moods.filter((m) => m.date >= from && m.date <= today)
  const link = moodLinks(state, today).find((l) => l.moodDiff > 0)
  const xp = totalXp(state)
  return {
    from,
    to: today,
    completions: sum.done,
    scheduled: sum.scheduled,
    rate: sum.rate,
    days,
    bestDay: bestDay && bestDay.done > 0 ? { date: bestDay.date, weekday: weekdayOf(bestDay.date), done: bestDay.done } : null,
    topHabit: top ? { name: top.h.name, icon: top.h.icon, color: top.h.color, count: top.n } : null,
    streak: streaks[0] && streaks[0].s > 0 ? { habit: streaks[0].h.name, icon: streaks[0].h.icon, days: streaks[0].s } : null,
    xpGained: xpWeek,
    level: levelFromXp(xp),
    avgMood: moods.length ? r1(moods.reduce((s, m) => s + m.mood, 0) / moods.length) : null,
    avgEnergy: moods.length ? r1(moods.reduce((s, m) => s + m.energy, 0) / moods.length) : null,
    moodLink: link ? { habit: link.habit, icon: link.icon, diff: link.moodDiff } : null,
    newAchievements: state.achievements.filter((a) => a.unlockedAt >= from).map((a) => a.key),
  }
}

export function buildNotifications(state, today) {
  const idx = indexLogs(state.logs)
  const out = []
  for (const h of activeHabits(state)) {
    const set = idx.get(h.id)
    const s = currentStreak(h, set, today)
    if (isScheduled(h, today) && !(set && set.has(today)) && s >= 3) {
      out.push({ id: `risk-${h.id}`, type: 'streak_risk', date: today, params: { habit: h.name, streak: s } })
    }
  }
  for (const g of state.goals) {
    const p = goalProgress(g, state, today)
    if (p.reached) out.push({ id: `goal-done-${g.id}`, type: 'goal_reached', date: today, params: { goal: g.title } })
    else if (p.percent >= 80) out.push({ id: `goal-close-${g.id}`, type: 'goal_close', date: today, params: { goal: g.title, percent: p.percent } })
  }
  for (const a of state.achievements) {
    if (a.unlockedAt >= shift(today, -6)) out.push({ id: `ach-${a.key}`, type: 'achievement', date: a.unlockedAt, params: { key: a.key } })
  }
  return out.sort((a, b) => (a.date < b.date ? 1 : -1))
}

export function buildCsv(state, from, to) {
  const byHabit = new Map(state.habits.map((h) => [h.id, h]))
  const txById = new Map(state.xpTx.map((t) => [t.id, t]))
  const esc = (v) => {
    const s = String(v ?? '')
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const rows = state.logs
    .filter((l) => l.date >= from && l.date <= to && byHabit.has(l.habitId))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((l) => {
      const h = byHabit.get(l.habitId)
      return [l.date, h.name, h.category, h.difficulty, txById.get(`${l.habitId}:${l.date}`)?.amount ?? 0].map(esc).join(',')
    })
  return ['date,habit,category,difficulty,xp', ...rows].join('\n')
}
