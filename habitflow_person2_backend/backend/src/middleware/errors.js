// Every error leaves the API in one shape: { error: { code, message, fields? } }.
import { ApiError } from '../lib/errors.js'

const CODES = { 400: 'VALIDATION_ERROR', 401: 'UNAUTHORIZED', 404: 'NOT_FOUND', 409: 'CONFLICT', 429: 'RATE_LIMITED' }

export const body = (status, message, fields) => ({
  error: { code: CODES[status] || 'ERROR', message, ...(fields ? { fields } : {}) },
})

export function notFound(req, res) {
  res.status(404).json(body(404, `No route ${req.method} ${req.path}`))
}

// Express 5 forwards errors thrown inside async handlers here automatically.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) return res.status(err.status).json(body(err.status, err.message, err.fields))
  if (err?.type === 'entity.parse.failed') return res.status(400).json(body(400, 'Request body is not valid JSON'))
  if (err?.type === 'entity.too.large') return res.status(400).json(body(400, 'Request body is too large'))
  console.error(err) // details stay in the server log, the client only sees a generic message
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on the server' } })
}
