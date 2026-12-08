/**
 * Server-only client for the external question-bank API (RAG_API_URL).
 * The bearer token is read here and never returned, logged or forwarded;
 * callers get `{ status, data }` and must map failures to generic codes.
 * With RAG_API_URL unset outside production, a built-in fixture answers instead.
 */
import { mockBank } from './questionBankMock.js'

export const BANK_TIMEOUT_MS = 60_000

const isProd = () => process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'

export const bankMode = () => {
  const url = (process.env.RAG_API_URL || '').trim()
  if (!url) return isProd() ? 'unconfigured' : 'mock'
  return (process.env.RAG_API_TOKEN || '').trim() ? 'live' : 'unconfigured'
}

/**
 * @param {string} path  e.g. '/api/v1/catalog'
 * @param {{method?: 'GET'|'POST', body?: object}} [opts]
 * @returns {Promise<{status:number, data:any}>}  status 0 = unreachable, 504 = timeout, 503 = unconfigured
 */
export async function bankRequest(path, { method = 'GET', body } = {}) {
  const mode = bankMode()
  if (mode === 'mock') return mockBank(path, method, body)
  if (mode === 'unconfigured') {
    console.error('Question bank: RAG_API_URL / RAG_API_TOKEN not configured')
    return { status: 503, data: null }
  }

  const base = process.env.RAG_API_URL.trim().replace(/\/+$/, '')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), BANK_TIMEOUT_MS)
  try {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${process.env.RAG_API_TOKEN.trim()}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      cache: 'no-store',
    })
    if (!res.ok) {
      console.error(`Question bank: ${method} ${path.split('?')[0]} -> ${res.status}`)
      return { status: res.status, data: null }
    }
    return { status: res.status, data: await res.json() }
  } catch (err) {
    const timedOut = err?.name === 'AbortError'
    console.error(`Question bank: ${timedOut ? 'timeout' : 'request failed'}`)
    return { status: timedOut ? 504 : 0, data: null }
  } finally {
    clearTimeout(timer)
  }
}

/** Upstream failure status -> safe { status, message-code } for the browser. */
export function failureFor(status) {
  if (status === 404) return { status: 404, message: 'noQuestions' }
  if (status === 422) return { status: 422, message: 'invalidInput' }
  if (status === 429) return { status: 429, message: 'bankBusy' }
  if (status === 504) return { status: 504, message: 'bankTimeout' }
  // 401/403 (token mismatch), 503 (unconfigured) -> server misconfiguration
  if (status === 401 || status === 403 || status === 503) return { status: 500, message: 'bankNotConfigured' }
  return { status: 502, message: 'bankUnavailable' }
}
