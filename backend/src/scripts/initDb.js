// Creates the tables: `npm run db:init`  (add `-- --reset` to drop everything first, development only).
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { pool } from '../db.js'

const dir = join(dirname(fileURLToPath(import.meta.url)), '../../sql')
if (process.argv.includes('--reset')) await pool.query(readFileSync(join(dir, 'reset.sql'), 'utf8'))
await pool.query(readFileSync(join(dir, 'schema.sql'), 'utf8'))
console.log('Database schema is ready.')
await pool.end()
