import {
  Apple, Bike, Book, Brain, Calendar, Coffee, Code, Crown, Dumbbell, Droplet, Flame, Footprints, Gem, Heart, Leaf,
  Lightbulb, Moon, Music, Palette, Pencil, Smile, Sparkles, Sun, Target, TrendingDown, TrendingUp, Trophy, Zap,
} from 'lucide-react'

/** Every icon a habit / insight / badge can use, addressed by a stable string key (stored in the database). */
export const ICONS = {
  book: Book, brain: Brain, bike: Bike, code: Code, coffee: Coffee, droplet: Droplet, dumbbell: Dumbbell, footprints: Footprints,
  heart: Heart, leaf: Leaf, moon: Moon, music: Music, palette: Palette, pencil: Pencil, sun: Sun, target: Target, apple: Apple,
  sparkles: Sparkles, flame: Flame, zap: Zap, crown: Crown, gem: Gem, smile: Smile, trophy: Trophy, lightbulb: Lightbulb,
  calendar: Calendar, trendingUp: TrendingUp, trendingDown: TrendingDown,
}
export const HABIT_ICON_KEYS = [
  'book', 'dumbbell', 'footprints', 'droplet', 'brain', 'moon', 'sun', 'pencil', 'heart', 'music', 'code', 'coffee', 'leaf', 'bike', 'apple', 'target', 'palette', 'sparkles',
]
export const HABIT_COLORS = ['#16a37a', '#3b82f6', '#14b8a6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#64748b']
export const CATEGORIES = ['health', 'fitness', 'learning', 'mindfulness', 'productivity', 'social', 'creative', 'other']
export const DIFFICULTIES = ['easy', 'medium', 'hard']
export const XP_BASE = { easy: 20, medium: 40, hard: 60 }
export const MOOD_FACES = ['😞', '😕', '😐', '🙂', '😄']

const ALL = [0, 1, 2, 3, 4, 5, 6]
const WEEKDAYS = [1, 2, 3, 4, 5]

/** Starter packs shown in onboarding. Names are bilingual because they become the user's own data. */
export const PACKS = [
  {
    id: 'exam',
    icon: 'book',
    habits: [
      { name: { en: 'Study block (50 min)', tr: 'Ders çalışma bloğu (50 dk)' }, icon: 'book', category: 'learning', difficulty: 'hard', schedule: WEEKDAYS, minutes: 50, color: '#8b5cf6' },
      { name: { en: 'Review notes', tr: 'Notları tekrar et' }, icon: 'pencil', category: 'learning', difficulty: 'medium', schedule: ALL, minutes: 15, color: '#3b82f6' },
      { name: { en: 'Sleep before midnight', tr: 'Gece yarısından önce uyu' }, icon: 'moon', category: 'health', difficulty: 'medium', schedule: ALL, minutes: null, color: '#64748b' },
      { name: { en: 'Drink 2L water', tr: '2 litre su iç' }, icon: 'droplet', category: 'health', difficulty: 'easy', schedule: ALL, minutes: null, color: '#14b8a6' },
    ],
  },
  {
    id: 'fit',
    icon: 'dumbbell',
    habits: [
      { name: { en: 'Workout', tr: 'Antrenman' }, icon: 'dumbbell', category: 'fitness', difficulty: 'hard', schedule: [1, 3, 5], minutes: 45, color: '#16a37a' },
      { name: { en: '8,000 steps', tr: '8.000 adım' }, icon: 'footprints', category: 'fitness', difficulty: 'medium', schedule: ALL, minutes: null, color: '#f59e0b' },
      { name: { en: 'Stretch', tr: 'Esneme' }, icon: 'leaf', category: 'fitness', difficulty: 'easy', schedule: ALL, minutes: 10, color: '#14b8a6' },
      { name: { en: 'Protein-rich breakfast', tr: 'Proteinli kahvaltı' }, icon: 'apple', category: 'health', difficulty: 'easy', schedule: ALL, minutes: null, color: '#ef4444' },
    ],
  },
  {
    id: 'calm',
    icon: 'brain',
    habits: [
      { name: { en: 'Meditate', tr: 'Meditasyon' }, icon: 'brain', category: 'mindfulness', difficulty: 'easy', schedule: ALL, minutes: 10, color: '#f59e0b' },
      { name: { en: 'Gratitude journal', tr: 'Şükran günlüğü' }, icon: 'pencil', category: 'mindfulness', difficulty: 'easy', schedule: ALL, minutes: 5, color: '#ec4899' },
      { name: { en: 'Walk outside', tr: 'Dışarıda yürüyüş' }, icon: 'sun', category: 'health', difficulty: 'medium', schedule: ALL, minutes: 20, color: '#16a37a' },
      { name: { en: 'No phone before bed', tr: 'Yatmadan önce telefon yok' }, icon: 'moon', category: 'mindfulness', difficulty: 'medium', schedule: ALL, minutes: null, color: '#64748b' },
    ],
  },
  {
    id: 'focus',
    icon: 'target',
    habits: [
      { name: { en: 'Plan the day', tr: 'Günü planla' }, icon: 'target', category: 'productivity', difficulty: 'easy', schedule: WEEKDAYS, minutes: 5, color: '#3b82f6' },
      { name: { en: 'Deep work (90 min)', tr: 'Derin çalışma (90 dk)' }, icon: 'code', category: 'productivity', difficulty: 'hard', schedule: WEEKDAYS, minutes: 90, color: '#8b5cf6' },
      { name: { en: 'Read 20 pages', tr: '20 sayfa kitap oku' }, icon: 'book', category: 'learning', difficulty: 'medium', schedule: ALL, minutes: 20, color: '#16a37a' },
      { name: { en: 'Inbox zero', tr: 'Gelen kutusunu boşalt' }, icon: 'sparkles', category: 'productivity', difficulty: 'easy', schedule: WEEKDAYS, minutes: 10, color: '#f59e0b' },
    ],
  },
]
