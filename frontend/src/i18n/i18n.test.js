import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import en from './en'
import tr from './tr'

const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]))
const files = walk('src').filter((f) => /\.(jsx?|js)$/.test(f) && !f.endsWith('.test.js') && !f.includes('i18n/'))
const source = files.map((f) => readFileSync(f, 'utf8')).join('\n')
const PREFIXES = ['common', 'nav', 'landing', 'auth', 'onb', 'pack', 'dash', 'quick', 'form', 'diff', 'cat', 'habits', 'toast', 'mood', 'cal', 'goals', 'analytics', 'insight', 'rec', 'wrapped', 'ach', 'lb', 'settings', 'report', 'notif', 'cmd', 'demo', 'nf']

describe('translations', () => {
  it('English and Turkish define exactly the same keys', () => {
    expect(Object.keys(tr).sort()).toEqual(Object.keys(en).sort())
  })
  it('uses the same {placeholders} in both languages', () => {
    const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join()
    for (const k of Object.keys(en)) expect(ph(tr[k]), k).toBe(ph(en[k]))
  })
  it('has no empty strings', () => {
    for (const [k, v] of Object.entries({ ...en })) expect(v.length, k).toBeGreaterThan(0)
    for (const [k, v] of Object.entries({ ...tr })) expect(v.length, k).toBeGreaterThan(0)
  })
  it('defines every key literally used in the source', () => {
    const re = new RegExp(`['"\`]((?:${PREFIXES.join('|')})\\.[a-z0-9_]+(?:\\.[a-z_]+)?)['"\`]`, 'g')
    const used = new Set([...source.matchAll(re)].map((m) => m[1]))
    const missing = [...used].filter((k) => !(k in en))
    expect(missing).toEqual([])
  })
  it('defines the dynamic key families', () => {
    const fam = [
      ...['easy', 'medium', 'hard'].map((d) => `diff.${d}`),
      ...['health', 'fitness', 'learning', 'mindfulness', 'productivity', 'social', 'creative', 'other'].map((c) => `cat.${c}`),
      ...['first_step', 'on_fire', 'unstoppable', 'habit_master', 'perfectionist', 'mood_explorer'].flatMap((a) => [`ach.${a}.name`, `ach.${a}.desc`]),
      ...['exam', 'fit', 'calm', 'focus'].flatMap((p) => [`pack.${p}`, `pack.${p}_d`]),
      ...['mood', 'wrapped', 'quick', 'streak', 'insights', 'cmd'].flatMap((f) => [`landing.f_${f}_t`, `landing.f_${f}_d`]),
      ...[1, 2, 3].flatMap((n) => [`landing.how${n}_t`, `landing.how${n}_d`]),
      ...['streak_risk', 'goal_close', 'goal_reached', 'achievement'].map((n) => `notif.${n}`),
      ...['morning', 'afternoon', 'evening'].map((g) => `dash.${g}`),
      ...['dashboard', 'habits', 'calendar', 'goals', 'analytics', 'mood', 'wrapped', 'achievements', 'leaderboard', 'settings'].map((n) => `nav.${n}`),
    ]
    expect(fam.filter((k) => !(k in en))).toEqual([])
  })
})
