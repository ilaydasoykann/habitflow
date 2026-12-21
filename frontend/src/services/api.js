// The ONLY place the UI talks to a backend. Every function maps to one endpoint in API_CONTRACT.md.
// Set VITE_USE_MOCK=false (and VITE_API_URL) to run against the real Express API — no UI change needed.
import { httpRequest } from './httpTransport'

// The mock is for local development only: the published site always uses the real API, whatever VITE_USE_MOCK says.
const USE_MOCK = import.meta.env.DEV && import.meta.env.VITE_USE_MOCK !== 'false'
let transport = httpRequest
if (USE_MOCK) {
  // dynamic import keeps the mock + seed engine out of the production bundle when talking to the real API
  transport = async (...args) => (await import('./mockTransport')).mockRequest(...args)
}
const call = (method, path, opts) => transport(method, path, opts)

export const isMock = USE_MOCK

export const api = {
  auth: {
    register: (body) => call('POST', '/api/auth/register', { body }),
    login: (body) => call('POST', '/api/auth/login', { body }),
    demo: (lang) => call('POST', '/api/auth/demo', { body: { lang } }),
    me: () => call('GET', '/api/auth/me'),
    updateMe: (body) => call('PATCH', '/api/auth/me', { body }),
  },
  habits: {
    list: () => call('GET', '/api/habits'),
    create: (body) => call('POST', '/api/habits', { body }),
    update: (id, body) => call('PUT', `/api/habits/${id}`, { body }),
    remove: (id) => call('DELETE', `/api/habits/${id}`),
  },
  logs: {
    list: (query) => call('GET', '/api/logs', { query }),
    complete: (habitId, date) => call('POST', `/api/habits/${habitId}/logs`, { body: { date } }),
    undo: (habitId, date) => call('DELETE', `/api/habits/${habitId}/logs/${date}`),
  },
  analytics: {
    overview: () => call('GET', '/api/analytics/overview'),
    weekly: () => call('GET', '/api/analytics/weekly'),
    monthly: () => call('GET', '/api/analytics/monthly'),
    heatmap: (query) => call('GET', '/api/analytics/heatmap', { query }),
    insights: () => call('GET', '/api/analytics/insights'),
    exportCsv: async (query) => (await call('GET', '/api/analytics/export', { query })).__csv,
  },
  moods: {
    list: (query) => call('GET', '/api/moods', { query }),
    save: (date, body) => call('PUT', `/api/moods/${date}`, { body }),
    links: () => call('GET', '/api/moods/links'),
  },
  goals: {
    list: () => call('GET', '/api/goals'),
    create: (body) => call('POST', '/api/goals', { body }),
    update: (id, body) => call('PUT', `/api/goals/${id}`, { body }),
    remove: (id) => call('DELETE', `/api/goals/${id}`),
  },
  achievements: { list: () => call('GET', '/api/achievements') },
  xp: { history: (query) => call('GET', '/api/xp/history', { query }) },
  leaderboard: { weekly: () => call('GET', '/api/leaderboard/weekly') },
  wrapped: { weekly: () => call('GET', '/api/wrapped/weekly') },
  notifications: { list: () => call('GET', '/api/notifications') },
}
