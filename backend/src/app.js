import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { config } from './config.js'
import { body, errorHandler, notFound } from './middleware/errors.js'
import { clientDate } from './middleware/clientDate.js'
import { requireAuth } from './middleware/auth.js'
import authRoutes from './routes/auth.js'
import habitRoutes from './routes/habits.js'
import goalRoutes from './routes/goals.js'
import moodRoutes from './routes/moods.js'
import miscRoutes from './routes/misc.js'

export function createApp() {
  const app = express()
  app.set('trust proxy', 1) // behind Render's proxy: use the real client IP for rate limiting
  app.disable('x-powered-by')

  app.use(helmet()) // safe default security headers
  app.use(
    cors({
      origin(origin, cb) {
        // no Origin header = curl / server-to-server; otherwise it must be one of CORS_ORIGIN
        if (!origin || config.corsOrigins.includes(origin)) return cb(null, true)
        cb(null, false)
      },
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Client-Date'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      maxAge: 86400,
    }),
  )
  app.use(express.json({ limit: '100kb' }))
  app.use(clientDate)

  // Rate limits (switched off in tests), counted per IP address. A whole classroom shares one address, so normal use
  // must fit many people; only WRONG passwords count towards the strict login limit.
  if (!config.isTest) {
    const limited = (limit, windowMs, options = {}) =>
      rateLimit({
        windowMs,
        limit,
        standardHeaders: true,
        legacyHeaders: false,
        ...options,
        handler: (req, res) => res.status(429).json(body(429, 'Too many requests, please try again later')),
      })
    app.use('/api/auth/login', limited(10, 15 * 60 * 1000, { skipSuccessfulRequests: true }))
    app.use('/api/auth/register', limited(60, 60 * 60 * 1000))
    app.use('/api', limited(5000, 15 * 60 * 1000))
  }

  app.get('/health', (req, res) => res.json({ ok: true })) // for Render's health check
  app.use('/api/auth', authRoutes)
  // everything below needs a valid token
  app.use('/api/habits', requireAuth, habitRoutes)
  app.use('/api/goals', requireAuth, goalRoutes)
  app.use('/api/moods', requireAuth, moodRoutes)
  app.use('/api', requireAuth, miscRoutes)

  app.use(notFound)
  app.use(errorHandler)
  return app
}
