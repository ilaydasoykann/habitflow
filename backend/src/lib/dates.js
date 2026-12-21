// Date helpers. All dates in HabitFlow are LOCAL calendar days stored as "yyyy-MM-dd".
// The client decides what "today" is (the user's time zone) and always sends the date explicitly,
// so the server never has to guess a time zone. Weekday numbers follow JS getDay(): 0 = Sunday ... 6 = Saturday.
import { differenceInCalendarDays, format, parseISO, startOfWeek } from 'date-fns'

export const fmt = (d) => format(d, 'yyyy-MM-dd')
export const todayStr = () => fmt(new Date())
// shift and weekdayOf run tens of thousands of times per request (streaks, heatmap, demo seed), so they use plain UTC day
// arithmetic instead of date-fns. A calendar day has no time zone, so the result is the same.
const DAY_MS = 86_400_000
const utcMs = (ds) => Date.parse(`${ds}T00:00:00Z`)
export const shift = (ds, n) => new Date(utcMs(ds) + n * DAY_MS).toISOString().slice(0, 10)
export const weekdayOf = (ds) => new Date(utcMs(ds)).getUTCDay()
export const weekStartOf = (ds) => fmt(startOfWeek(parseISO(ds), { weekStartsOn: 1 }))
export const diffDays = (a, b) => differenceInCalendarDays(parseISO(a), parseISO(b))

/** A habit is scheduled on a date if the date is on/after its start and its weekday is in the schedule. */
export const isScheduled = (habit, ds) => ds >= habit.startDate && habit.schedule.includes(weekdayOf(ds))

export function dateRange(from, to) {
  const out = []
  for (let ds = from; ds <= to; ds = shift(ds, 1)) out.push(ds)
  return out
}

/** Display order of weekdays, Monday first. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]
