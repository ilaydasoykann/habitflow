// Protects routes: reads "Authorization: Bearer <jwt>", checks the signature, and loads the user.
import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { query } from '../db.js'
import { ApiError } from '../lib/errors.js'

export const signToken = (userId) => jwt.sign({ sub: userId }, config.jwtSecret, { expiresIn: config.jwtExpiresIn })

export async function requireAuth(req, res, next) {
  const header = req.get('Authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) throw new ApiError(401, 'Please sign in again')
  let payload
  try {
    payload = jwt.verify(token, config.jwtSecret)
  } catch {
    throw new ApiError(401, 'Please sign in again') // expired, tampered or malformed
  }
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [payload.sub])
  if (!rows[0]) throw new ApiError(401, 'Please sign in again')
  req.user = rows[0]
  next()
}
