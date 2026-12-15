// TEMPORARY answers for the endpoints Person 3 will implement. They return a fixed example (stubs/*.json, copied from docs/samples)
// so the frontend can load while the real calculations are not written yet. The numbers are NOT the user's real data.
// Person 3: replace each `stub(...)` in the routes with a real query + the rule in docs/ALGORITHMS.md.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const dir = dirname(fileURLToPath(import.meta.url))
const cache = {}
const load = (name) => (cache[name] ??= JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8')))

export const stub = (name) => (req, res) => res.json(load(name))
