// Real transport: talks to the Express backend with the same method/path/JSON as the mock.
import { ApiError } from './errors'
import { todayStr } from '../lib/dates'

const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '')

export async function httpRequest(method, path, { query = {}, body } = {}) {
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== '')).toString()
  const token = (() => {
    try {
      return localStorage.getItem('hf_token')
    } catch {
      return null
    }
  })()
  let res
  try {
    res = await fetch(`${BASE}${path}${qs ? `?${qs}` : ''}`, {
      method,
      headers: { 'X-Client-Date': todayStr(), ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.')
  }
  const type = res.headers.get('content-type') || ''
  if (!res.ok) {
    const data = type.includes('json') ? await res.json().catch(() => ({})) : {}
    throw new ApiError(res.status, data?.error?.message || res.statusText || 'Request failed', data?.error?.fields)
  }
  if (type.includes('text/csv')) return { __csv: await res.text() }
  return type.includes('json') ? res.json() : null
}
