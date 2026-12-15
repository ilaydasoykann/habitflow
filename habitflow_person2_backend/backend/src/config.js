// All configuration comes from environment variables (see .env.example). Nothing secret lives in the code.
import 'dotenv/config'

const isTest = process.env.NODE_ENV === 'test'

export const config = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL,
  // Several origins can be given, separated by commas (e.g. localhost + the Vercel site).
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: '7d',
  // Neon / Render Postgres need SSL; a local Postgres does not.
  dbSsl: process.env.DB_SSL === 'true',
  isTest,
}

if (!config.databaseUrl) throw new Error('DATABASE_URL is missing. Copy .env.example to .env and fill it in.')
if (!config.jwtSecret || config.jwtSecret.length < 16) throw new Error('JWT_SECRET is missing or too short (use at least 16 random characters).')
