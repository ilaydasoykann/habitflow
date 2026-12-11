// Natural-language quick add: "Hafta içi her gün 20 dk kitap oku" → a ready-to-save habit.
// Rule-based (regex) and fully client-side — works in Turkish and English, no AI API involved.

const W = (p) => new RegExp(`(?<![\\p{L}])(?:${p})(?![\\p{L}])`, 'iu')

const DAY_NAMES = [
  [1, 'pazartesi|pzt|monday|mon'],
  [2, 'salı|sali|sal|tuesday|tue|tues'],
  [3, 'çarşamba|carsamba|çar|car|wednesday|wed'],
  [4, 'perşembe|persembe|per|thursday|thu|thur|thurs'],
  [5, 'cuma|friday|fri'],
  [6, 'cumartesi|cmt|saturday|sat'],
  [0, 'pazar|paz|sunday|sun'],
]
const GROUPS = [
  [[0, 1, 2, 3, 4, 5, 6], W('her\\s*g[üu]n|every\\s*day|daily|each\\s*day|everyday')],
  [[1, 2, 3, 4, 5], W('hafta\\s*i[çc]i|weekdays?|work\\s*days?')],
  [[0, 6], W('hafta\\s*sonu|weekends?')],
]
const PER_WEEK = {
  1: [1], 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6],
}

const CATEGORIES = [
  ['mindfulness', 'meditasyon|meditat\\w*|nefes|breath\\w*|g[üu]nl[üu]k\\s*yaz|journal\\w*|[şs][üu]k[üu]r|gratitude|mindful\\w*'],
  ['fitness', 'ko[şs]\\w*|run\\w*|spor|gym|y[üu]r[üu]\\w*|walk\\w*|egzersiz|workout|yoga|plank|push-?ups?|squat\\w*|bisiklet|bike|cycl\\w*|swim\\w*|y[üu]z\\w*'],
  ['health', 'su\\b|water|uyku|sleep|vitamin\\w*|di[şs]|teeth|floss|sa[ğg]l[ıi]k|health\\w*|meyve|fruit|sebze'],
  ['learning', 'kitap|oku\\w*|read\\w*|ders|study|[çc]al[ıi][şs]\\w*|kod\\w*|code|coding|dil\\b|language|[öo][ğg]ren\\w*|learn\\w*|duolingo|kelime|vocab\\w*'],
  ['creative', '[çc]iz\\w*|draw\\w*|m[üu]zik|music|gitar|guitar|piyano|piano|yaz\\w*|writ\\w*|foto[ğg]raf|photo\\w*'],
  ['social', 'ara\\b|call|arkada[şs]|friend\\w*|aile|family|mesaj|text'],
  ['productivity', 'planla\\w*|plan\\b|e-?posta|email|temizle\\w*|clean\\w*|d[üu]zen\\w*|organi[sz]e|inbox|todo|g[öo]rev'],
]
const ICON_BY_CATEGORY = {
  fitness: 'dumbbell', health: 'droplet', learning: 'book', mindfulness: 'brain',
  creative: 'palette', social: 'heart', productivity: 'target', other: 'sparkles',
}
const ICON_KEYWORDS = [
  ['droplet', 'su\\b|water'],
  ['moon', 'uyku|sleep'],
  ['code', 'kod\\w*|cod(e|ing)'],
  ['music', 'm[üu]zik|music|gitar|guitar|piyano|piano'],
  ['footprints', 'ko[şs]\\w*|run\\w*|y[üu]r[üu]\\w*|walk\\w*'],
  ['book', 'kitap|oku\\w*|read\\w*'],
  ['bike', 'bisiklet|bike|cycl\\w*'],
  ['coffee', 'kahve|coffee'],
]

export function quickParse(input) {
  const raw = (input || '').trim()
  let text = raw.toLowerCase().replace(/̇/g, '')
  const result = { name: '', schedule: null, minutes: null, difficulty: null, category: 'other', icon: 'sparkles', found: { days: false, minutes: false, difficulty: false, category: false } }
  if (!text) return result

  // --- days
  const days = new Set()
  for (const [list, re] of GROUPS) {
    if (re.test(text)) {
      list.forEach((d) => days.add(d))
      text = text.replace(re, ' ')
    }
  }
  const perWeek = text.match(/(?:haftada|week(?:ly)?\s*:?)?\s*(\d)\s*(?:g[üu]n|times?\s*(?:a|per)\s*week|x\s*(?:a|per)?\s*week|days?\s*(?:a|per)\s*week)(?:\s*haftada)?/iu)
  if (!days.size && perWeek && PER_WEEK[Number(perWeek[1])]) {
    PER_WEEK[Number(perWeek[1])].forEach((d) => days.add(d))
    text = text.replace(perWeek[0], ' ')
  }
  for (const [d, names] of DAY_NAMES) {
    const re = W(names)
    if (re.test(text)) {
      days.add(d)
      text = text.replace(new RegExp(re.source, 'giu'), ' ')
    }
  }
  if (days.size) {
    result.schedule = [...days].sort((a, b) => a - b)
    result.found.days = true
    text = text.replace(W('g[üu]nleri|g[üu]n[üu]|g[üu]nlerde|days'), ' ')
  }

  // --- duration
  const hours = text.match(/(\d+(?:[.,]\d+)?)\s*(?:saat|hours?|hrs?)\b/iu)
  const mins = text.match(/(\d+)\s*(?:dk|dakika|min|mins|minutes?)(?![\p{L}])/iu)
  let minutes = 0
  if (hours) {
    minutes += Math.round(parseFloat(hours[1].replace(',', '.')) * 60)
    text = text.replace(hours[0], ' ')
  }
  if (mins) {
    minutes += Number(mins[1])
    text = text.replace(mins[0], ' ')
  }
  if (minutes > 0) {
    result.minutes = Math.min(minutes, 600)
    result.found.minutes = true
  }

  // --- difficulty
  const diffs = [
    ['hard', W('zor|hard|challenging|yoğun|intense')],
    ['easy', W('kolay|easy|light|hafif')],
    ['medium', W('orta|medium|moderate')],
  ]
  for (const [d, re] of diffs) {
    if (re.test(text)) {
      result.difficulty = d
      result.found.difficulty = true
      text = text.replace(re, ' ')
      break
    }
  }
  if (!result.difficulty) result.difficulty = result.minutes >= 45 ? 'hard' : result.minutes && result.minutes < 15 ? 'easy' : 'medium'

  // --- category + icon (look at the cleaned text)
  for (const [cat, p] of CATEGORIES) {
    if (new RegExp(p, 'iu').test(text)) {
      result.category = cat
      result.found.category = true
      break
    }
  }
  result.icon = ICON_BY_CATEGORY[result.category]
  for (const [icon, p] of ICON_KEYWORDS) {
    if (new RegExp(p, 'iu').test(text)) {
      result.icon = icon
      break
    }
  }

  // --- name: whatever is left, tidied
  let name = text
    .replace(/(?<![\p{L}])(her|every|each|ve|and|for|on|at|to|haftada|per|a|the)(?![\p{L}])/giu, ' ')
    .replace(/[,.;:!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!name) name = raw.replace(/\s+/g, ' ')
  result.name = name.charAt(0).toLocaleUpperCase() + name.slice(1)
  return result
}
