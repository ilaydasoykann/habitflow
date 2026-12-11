// Turns the structured insight / recommendation objects from the API into localised sentences.
export function describeInsight(item, t, weekday) {
  const p = item.params || {}
  const abs1 = (n) => Math.abs(n).toFixed(1)
  switch (item.type) {
    case 'no_data':
      return { icon: 'sparkles', tone: 'info', text: t('insight.no_data') }
    case 'best_habit':
      return { icon: 'trophy', tone: 'good', text: t('insight.best_habit', { habit: p.habit, rate: p.rate }) }
    case 'weakest_habit':
      return { icon: 'trendingDown', tone: 'warn', text: t('insight.weakest_habit', { habit: p.habit, rate: p.rate }) }
    case 'best_weekday':
      return { icon: 'calendar', tone: 'good', text: t('insight.best_weekday', { day: weekday(p.day, 'long'), rate: p.rate }) }
    case 'worst_weekday':
      return { icon: 'calendar', tone: 'warn', text: t('insight.worst_weekday', { day: weekday(p.day, 'long'), rate: p.rate }) }
    case 'week_delta':
      return p.delta >= 0
        ? { icon: 'trendingUp', tone: 'good', text: t('insight.week_up', { delta: p.delta, current: p.current }) }
        : { icon: 'trendingDown', tone: 'warn', text: t('insight.week_down', { delta: Math.abs(p.delta), current: p.current }) }
    case 'mood_link':
      return p.diff > 0
        ? { icon: 'smile', tone: 'good', text: t('insight.mood_pos', { habit: p.habit, diff: abs1(p.diff) }) }
        : { icon: 'smile', tone: 'warn', text: t('insight.mood_neg', { habit: p.habit, diff: abs1(p.diff) }) }
    case 'streak_milestone':
      return { icon: 'flame', tone: 'info', text: t('insight.streak_milestone', { habit: p.habit, streak: p.streak, left: p.left, target: p.target }) }
    case 'goal_close':
      return { icon: 'target', tone: 'good', text: t('insight.goal_close', { goal: p.goal, percent: p.percent }) }
    case 'rec_lighten':
      return { icon: 'lightbulb', tone: 'rec', text: t('rec.lighten', { habit: p.habit }) }
    case 'rec_hard_on_best_day':
      return { icon: 'lightbulb', tone: 'rec', text: t('rec.hard_on_best_day', { day: weekday(p.day, 'long'), worstDay: weekday(p.worstDay, 'long') }) }
    case 'rec_mood':
      return { icon: 'lightbulb', tone: 'rec', text: t('rec.mood', { habit: p.habit }) }
    case 'rec_keep_going':
      return { icon: 'lightbulb', tone: 'rec', text: t('rec.keep_going') }
    default:
      return { icon: 'sparkles', tone: 'info', text: item.type }
  }
}
