import { Award, BarChart3, CalendarDays, Gift, HeartPulse, LayoutDashboard, ListChecks, Settings, Target, Trophy } from 'lucide-react'

export const NAV = [
  { to: '/app', end: true, key: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/app/habits', key: 'nav.habits', icon: ListChecks },
  { to: '/app/calendar', key: 'nav.calendar', icon: CalendarDays },
  { to: '/app/goals', key: 'nav.goals', icon: Target },
  { to: '/app/analytics', key: 'nav.analytics', icon: BarChart3 },
  { to: '/app/mood', key: 'nav.mood', icon: HeartPulse },
  { to: '/app/wrapped', key: 'nav.wrapped', icon: Gift },
  { to: '/app/achievements', key: 'nav.achievements', icon: Award },
  { to: '/app/leaderboard', key: 'nav.leaderboard', icon: Trophy },
  { to: '/app/settings', key: 'nav.settings', icon: Settings },
]

/** The five tabs shown in the mobile bottom bar. */
export const MOBILE_TABS = ['/app', '/app/habits', '/app/calendar', '/app/analytics']
