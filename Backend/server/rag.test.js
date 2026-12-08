import { describe, it, expect, vi, afterEach } from 'vitest'
import { ragHandler, validateBody, MOCK_RESPONSE } from './rag.js'

function mockRes() {
  const res = { code: 200, body: null, headers: {} }
  res.status = (c) => ((res.code = c), res)
  res.json = (b) => ((res.body = b), res)
  res.setHeader = (k, v) => ((res.headers[k] = v), res)
  return res
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('validateBody', () => {
  it('trims and defaults top_k', () => {
    expect(validateBody({ query: '  hi  ' }).value).toEqual({ query: 'hi', top_k: 3 })
  })
  it('rejects empty, non-string, long and bad top_k', () => {
    expect(validateBody({ query: '   ' }).error).toBeTruthy()
    expect(validateBody({ query: 5 }).error).toBeTruthy()
    expect(validateBody({ query: 'a'.repeat(2001) }).error).toBeTruthy()
    expect(validateBody({ query: 'a', top_k: 6 }).error).toBeTruthy()
    expect(validateBody({ query: 'a', top_k: 1.5 }).error).toBeTruthy()
    expect(validateBody(null).error).toBeTruthy()
  })
})

describe('ragHandler', () => {
  it('returns mock data when unconfigured outside production', async () => {
    vi.stubEnv('RAG_API_URL', '')
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('VERCEL', '')
    const res = mockRes()
    await ragHandler({ body: { query: 'x' } }, res)
    expect(res.body).toEqual(MOCK_RESPONSE)
    expect(res.headers['Cache-Control']).toBe('no-store')
  })

  it('500s in production when unconfigured', async () => {
    vi.stubEnv('RAG_API_URL', '')
    vi.stubEnv('NODE_ENV', 'production')
    const res = mockRes()
    await ragHandler({ body: { query: 'x' } }, res)
    expect(res.code).toBe(500)
  })

  it('forwards with bearer token and never leaks upstream errors', async () => {
    vi.stubEnv('RAG_API_URL', 'https://rag.example/')
    vi.stubEnv('RAG_API_TOKEN', 'secret-token')
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({ detail: 'bad secret-token' }) })
    vi.stubGlobal('fetch', fetchMock)
    const res = mockRes()
    await ragHandler({ body: { query: 'x', top_k: 2 } }, res)
    expect(fetchMock.mock.calls[0][0]).toBe('https://rag.example/api/v1/chat')
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer secret-token')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ query: 'x', top_k: 2 })
    expect(res.code).toBe(500)
    expect(JSON.stringify(res.body)).not.toContain('secret-token')
  })

  it('422s on invalid input before any upstream call', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const res = mockRes()
    await ragHandler({ body: { query: '' } }, res)
    expect(res.code).toBe(422)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
