import { api } from '../services/api'
import { quickParse } from './quickParse'

const COLOR_BY_CATEGORY = {
  fitness: '#16a37a', health: '#14b8a6', learning: '#3b82f6', mindfulness: '#f59e0b',
  creative: '#ec4899', social: '#ef4444', productivity: '#8b5cf6', other: '#64748b',
}

/** Parse a natural-language sentence and create the habit straight away. */
export async function quickCreate(text) {
  const p = quickParse(text)
  if (!p.name) throw new Error('empty')
  return api.habits.create({
    name: p.name.slice(0, 60),
    icon: p.icon,
    color: COLOR_BY_CATEGORY[p.category],
    category: p.category,
    difficulty: p.difficulty,
    schedule: p.schedule || [0, 1, 2, 3, 4, 5, 6],
    minutes: p.minutes,
  })
}
