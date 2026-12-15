// PostgreSQL connection pool. Every query uses $1, $2 ... placeholders (never string concatenation) → no SQL injection.
import pg from 'pg'
import { config } from './config.js'

// DATE columns come back as plain "yyyy-MM-dd" strings instead of JS Date objects (which would shift by time zone).
pg.types.setTypeParser(1082, (v) => v)

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  ssl: config.dbSsl ? { rejectUnauthorized: false } : undefined,
  max: 10,
})

export const query = (text, params) => pool.query(text, params)

/** Run several statements atomically: all succeed or none are saved. */
export async function transaction(fn) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
