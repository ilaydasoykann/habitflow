import { describe, expect, it } from 'vitest'
import { shift } from '../lib/dates'
import {
  applyCompletion, applyMood, applyUndo, buildInsights, buildWrapped, currentStreak, emptyState, indexLogs,
  levelFromXp, longestStreak, moodLinks, streakBonus, totalXp,
} from './engine'
import { buildDemoState } from './seed'

const TODAY = '2026-12-09' // a Wednesday
const mk = (over = {}) => ({
  id: 'h1', name: 'Run', icon: 'footprints', color: '#000', category: 'fitness', difficulty: 'medium',
  schedule: [1, 3, 5], minutes: null, startDate: '2026-10-01', archived: false, ...over,
})
const withHabit = (h = mk()) => ({ ...emptyState(), habits: [h] })

describe('streaks', () => {
  it('only counts scheduled days — unscheduled days never break a streak', () => {
    // Mon 12-07 and Fri 12-04 and Wed 12-02 done; Tue/Thu/etc are not scheduled
    const logs = ['2026-12-02', '2026-12-04', '2026-12-07', '2026-12-09'].map((date) => ({ habitId: 'h1', date }))
    expect(currentStreak(mk(), indexLogs(logs).get('h1'), TODAY)).toBe(4)
  })
  it('does not break the streak while today is still pending', () => {
    const logs = ['2026-12-02', '2026-12-04', '2026-12-07'].map((date) => ({ habitId: 'h1', date }))
    expect(currentStreak(mk(), indexLogs(logs).get('h1'), TODAY)).toBe(3)
  })
  it('breaks on a missed scheduled day', () => {
    const logs = ['2026-12-02', '2026-12-07'].map((date) => ({ habitId: 'h1', date })) // Fri 12-04 missed
    expect(currentStreak(mk(), indexLogs(logs).get('h1'), TODAY)).toBe(1)
  })
  it('tracks the longest streak separately from the current one', () => {
    const logs = ['2026-11-02', '2026-11-04', '2026-11-06', '2026-11-09', '2026-12-07'].map((date) => ({ habitId: 'h1', date }))
    expect(longestStreak(mk(), indexLogs(logs).get('h1'), TODAY)).toBe(4)
    // Mon 12-07 is done but Fri 12-04 was missed, so the current run is 1 while the best ever is 4
    expect(currentStreak(mk(), indexLogs(logs).get('h1'), TODAY)).toBe(1)
  })
})

describe('XP and levels', () => {
  it('awards base XP by difficulty plus a capped streak bonus', () => {
    expect(streakBonus(3)).toBe(6)
    expect(streakBonus(40)).toBe(30)
    const { reward } = applyCompletion(withHabit(), 'h1', TODAY, TODAY)
    expect(reward).toMatchObject({ base: 40, bonus: 2, xpGained: 42, streak: 1, duplicate: false })
  })
  it('never pays twice for the same habit and date', () => {
    const s1 = applyCompletion(withHabit(), 'h1', TODAY, TODAY).state
    const again = applyCompletion(s1, 'h1', TODAY, TODAY)
    expect(again.reward.duplicate).toBe(true)
    expect(again.reward.xpGained).toBe(0)
    expect(totalXp(again.state)).toBe(42)
  })
  it('undo removes the XP, and completing again pays the same amount (no farming)', () => {
    let s = applyCompletion(withHabit(), 'h1', TODAY, TODAY).state
    const undone = applyUndo(s, 'h1', TODAY, TODAY)
    expect(undone.result.xpRemoved).toBe(42)
    expect(totalXp(undone.state)).toBe(0)
    s = applyCompletion(undone.state, 'h1', TODAY, TODAY).state
    expect(totalXp(s)).toBe(42)
  })
  it('a level is 250 XP', () => {
    expect(levelFromXp(0)).toBe(1)
    expect(levelFromXp(249)).toBe(1)
    expect(levelFromXp(250)).toBe(2)
  })
  it('rejects future and too-old dates', () => {
    expect(() => applyCompletion(withHabit(), 'h1', shift(TODAY, 1), TODAY)).toThrow(/future/i)
    expect(() => applyCompletion(withHabit(), 'h1', shift(TODAY, -8), TODAY)).toThrow(/last 7 days/i)
    expect(() => applyCompletion(withHabit(), 'nope', TODAY, TODAY)).toThrow(/not found/i)
  })
})

describe('achievements', () => {
  it('unlocks First Step on the first completion, once', () => {
    const r = applyCompletion(withHabit(), 'h1', TODAY, TODAY)
    expect(r.reward.newAchievements).toContain('first_step')
    const next = applyCompletion(r.state, 'h1', shift(TODAY, -2), TODAY)
    expect(next.reward.newAchievements).not.toContain('first_step')
  })
  it('unlocks Mood Explorer after 7 check-ins', () => {
    let s = emptyState()
    let last
    for (let i = 6; i >= 0; i--) last = applyMood(s, { date: shift(TODAY, -i), mood: 3, energy: 3 }, TODAY)
    s = last.state
    expect(s.achievements.map((a) => a.key)).not.toContain('mood_explorer') // each call started from emptyState
    s = emptyState()
    for (let i = 6; i >= 0; i--) {
      const r = applyMood(s, { date: shift(TODAY, -i), mood: 3, energy: 3 }, TODAY)
      s = r.state
      last = r
    }
    expect(last.newAchievements).toContain('mood_explorer')
  })
  it('validates mood input', () => {
    expect(() => applyMood(emptyState(), { date: TODAY, mood: 9, energy: 3 }, TODAY)).toThrow()
  })
})

describe('demo account', () => {
  const state = buildDemoState(TODAY, 'en')
  it('has realistic, internally consistent data', () => {
    expect(state.habits).toHaveLength(5)
    expect(state.logs.length).toBeGreaterThan(150)
    expect(state.moods.length).toBeGreaterThan(50)
    const keys = state.achievements.map((a) => a.key)
    expect(keys).toEqual(expect.arrayContaining(['first_step', 'on_fire', 'unstoppable', 'habit_master', 'mood_explorer']))
    expect(keys).not.toContain('perfectionist')
    expect(new Set(state.logs.map((l) => `${l.habitId}:${l.date}`)).size).toBe(state.logs.length)
    expect(totalXp(state)).toBe(state.xpTx.reduce((s, t) => s + t.amount, 0))
  })
  it('leaves some habits pending today so the demo has something to tick off', () => {
    const idx = indexLogs(state.logs)
    expect(idx.get('h_read')?.has(TODAY)).toBeFalsy()
    expect(idx.get('h_study')?.has(TODAY)).toBeFalsy()
  })
  it('finds the mood ↔ habit link that was planted in the data', () => {
    const links = moodLinks(state, TODAY)
    const run = links.find((l) => l.habitId === 'h_run')
    expect(run).toBeTruthy()
    expect(run.moodDiff).toBeGreaterThan(0.4)
  })
  it('produces insights, recommendations and a weekly wrap', () => {
    const { insights, recommendations } = buildInsights(state, TODAY)
    expect(insights.length).toBeGreaterThan(2)
    expect(recommendations.length).toBeGreaterThan(0)
    const w = buildWrapped(state, TODAY)
    expect(w.completions).toBeGreaterThan(5)
    expect(w.topHabit).toBeTruthy()
  })
})
