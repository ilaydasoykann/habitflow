// The browser sends its LOCAL day in the X-Client-Date header, so "today" is the user's today,
// not the server's (the server runs in UTC and would be a day off around midnight).
import { todayStr } from '../lib/dates.js'

import { isRealDate } from '../lib/validate.js'

export function clientDate(req, res, next) {
  const h = req.get('X-Client-Date')
  req.today = isRealDate(h) ? h : todayStr()
  next()
}
