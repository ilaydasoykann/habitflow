import { describe, expect, it } from 'vitest'
import { quickParse } from './quickParse'

describe('quickParse', () => {
  it('parses a Turkish sentence', () => {
    const r = quickParse('Hafta içi her gün 20 dk kitap oku')
    expect(r.schedule).toEqual([0, 1, 2, 3, 4, 5, 6]) // "her gün" covers every weekday
    expect(r.minutes).toBe(20)
    expect(r.category).toBe('learning')
    expect(r.name.toLowerCase()).toContain('kitap')
  })
  it('parses weekdays in English', () => {
    const r = quickParse('Weekdays 45 min deep study')
    expect(r.schedule).toEqual([1, 2, 3, 4, 5])
    expect(r.minutes).toBe(45)
    expect(r.difficulty).toBe('hard')
    expect(r.name).toBe('Deep study')
  })
  it('parses named days in Turkish, including salı and cumartesi', () => {
    const r = quickParse('Pazartesi salı cumartesi yoga')
    expect(r.schedule).toEqual([1, 2, 6])
    expect(r.category).toBe('fitness')
  })
  it('does not confuse pazar with pazartesi, or cuma with cumartesi', () => {
    expect(quickParse('pazartesi koşu').schedule).toEqual([1])
    expect(quickParse('cumartesi koşu').schedule).toEqual([6])
    expect(quickParse('pazar koşu').schedule).toEqual([0])
  })
  it('understands "3 times a week" and hours', () => {
    const r = quickParse('Run 3 times a week 1 hour')
    expect(r.schedule).toEqual([1, 3, 5])
    expect(r.minutes).toBe(60)
    expect(r.icon).toBe('footprints')
  })
  it('honours explicit difficulty words', () => {
    expect(quickParse('her gün su iç kolay').difficulty).toBe('easy')
    expect(quickParse('zor antrenman her gün').difficulty).toBe('hard')
  })
  it('returns a sensible default for plain text and empty input', () => {
    const r = quickParse('Journal')
    expect(r.name).toBe('Journal')
    expect(r.schedule).toBeNull()
    expect(quickParse('').name).toBe('')
  })
})
