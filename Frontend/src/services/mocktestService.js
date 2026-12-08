import { api, normalizedError } from '@/lib/axios'

/** The first call after idle can take 10-30 s (cold start): allow 60 s. */
const SLOW = { timeout: 60_000 }

const run = async (call) => {
  try {
    const { data } = await call()
    return data
  } catch (e) {
    throw normalizedError(e)
  }
}

/** Question-bank mock tests. Every call goes to our server; the bank token never reaches the browser. */
export const mocktestService = {
  catalog: () => run(() => api.get('/mocktest/catalog', SLOW)),
  buildTest: (body) => run(() => api.post('/mocktest/test', body, SLOW)),
  grade: (body) => run(() => api.post('/mocktest/grade', body, SLOW)),
  saveAttempt: (body) => run(() => api.post('/mocktest/attempts', body, SLOW)),
  attempts: () => run(() => api.get('/mocktest/attempts')),
  attempt: (id) => run(() => api.get(`/mocktest/attempts/${encodeURIComponent(id)}`)),
  document: (id) => run(() => api.get(`/mocktest/document/${encodeURIComponent(id)}`, SLOW)),
  explain: (query) => run(() => api.post('/mocktest/explain', { query }, SLOW)),
}

/** i18n key (under `mocktest.errors`) for a normalized service error. */
export function errorKey(err) {
  const msg = err?.message
  if (['noQuestions', 'invalidInput', 'bankBusy', 'bankTimeout', 'bankNotConfigured', 'bankUnavailable'].includes(msg)) {
    return msg
  }
  if (err?.status === 0) return msg === 'timeout' ? 'bankTimeout' : 'network'
  if (err?.status === 429) return 'bankBusy'
  return 'generic'
}
