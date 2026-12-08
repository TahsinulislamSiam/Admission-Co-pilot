/**
 * Server-side proxy to the external RAG question-answering API.
 *
 *   POST /api/rag   { query: string (1-2000), top_k?: int 1-5 (default 3) }
 *
 * The bearer token (RAG_API_TOKEN) is read from the environment here and never
 * sent to the browser. Upstream bodies are never forwarded: failures become a
 * generic `{ error }` so internals cannot leak.
 *
 * Mock mode: when RAG_API_URL is unset outside production, a fixed sample
 * response is returned so the UI can be developed without the real API.
 */

export const RAG_TIMEOUT_MS = 60_000
export const MAX_QUERY_LENGTH = 2000

export const MOCK_RESPONSE = {
  answer:
    '[নমুনা / sample] The mean of the first five natural numbers is 3. This is a demo answer shown because RAG_API_URL is not set.',
  model: 'mock',
  sources: [
    {
      rank: 1,
      score: 0.91,
      document: {
        document_id: 'mock-001',
        question: 'প্রথম ৫টি স্বাভাবিক সংখ্যার গড় কত? (Mean of the first 5 natural numbers?)',
        options: { A: '2', B: '3', C: '4', D: '5' },
        correct_answer: 'B',
        solution: '(1+2+3+4+5)/5 = 15/5 = 3',
        solution_available: true,
        subject: 'Mathematics',
        paper: '1st Paper',
        chapter: 'Statistics',
        language: 'en',
      },
    },
    {
      rank: 2,
      score: 0.74,
      document: {
        document_id: 'mock-002',
        question: 'পানির রাসায়নিক সংকেত কোনটি?',
        options: { A: 'CO₂', B: 'H₂O', C: 'NaCl', D: 'O₂' },
        correct_answer: 'B',
        solution: null,
        solution_available: false,
        subject: 'Chemistry',
        paper: '1st Paper',
        chapter: 'Qualitative Chemistry',
        language: 'bn',
      },
    },
  ],
  notice: 'Sample data for local development only.',
}

/** Validate the browser payload. Returns `{ value }` or `{ error }`. */
export function validateBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Invalid request.' }
  }
  if (typeof body.query !== 'string') return { error: 'Please enter a question.' }
  const query = body.query.trim()
  if (!query) return { error: 'Please enter a question.' }
  if (query.length > MAX_QUERY_LENGTH) {
    return { error: `Question is too long (max ${MAX_QUERY_LENGTH} characters).` }
  }
  let topK = 3
  if (body.top_k !== undefined && body.top_k !== null) {
    if (!Number.isInteger(body.top_k) || body.top_k < 1 || body.top_k > 5) {
      return { error: 'top_k must be an integer between 1 and 5.' }
    }
    topK = body.top_k
  }
  return { value: { query, top_k: topK } }
}

/** Map an upstream status to a safe status + generic message. */
function upstreamFailure(status) {
  if (status === 401 || status === 403) {
    // Token mismatch: a deployment problem, not something the user can fix.
    return { status: 500, error: 'The search service is not configured correctly.' }
  }
  if (status === 422) return { status: 422, error: 'The question could not be processed.' }
  if (status === 429) return { status: 429, error: 'Too many requests. Please try again shortly.' }
  if (status >= 500) return { status: 502, error: 'The search service is temporarily unavailable.' }
  return { status: 502, error: 'The search service returned an unexpected response.' }
}

export async function ragHandler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  const baseUrl = (process.env.RAG_API_URL || '').trim().replace(/\/+$/, '')
  const token = (process.env.RAG_API_TOKEN || '').trim()
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'

  const parsed = validateBody(req.body)
  if (parsed.error) return res.status(422).json({ error: parsed.error })

  if (!baseUrl && !isProd) return res.json(MOCK_RESPONSE)

  if (!baseUrl || !token) {
    console.error('RAG proxy: RAG_API_URL / RAG_API_TOKEN not configured')
    return res.status(500).json({ error: 'The search service is not configured.' })
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), RAG_TIMEOUT_MS)
  try {
    const upstream = await fetch(`${baseUrl}/api/v1/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(parsed.value),
      signal: controller.signal,
      cache: 'no-store',
    })

    if (!upstream.ok) {
      console.error(`RAG proxy: upstream responded ${upstream.status}`)
      const f = upstreamFailure(upstream.status)
      return res.status(f.status).json({ error: f.error })
    }

    const data = await upstream.json()
    return res.json({
      answer: typeof data.answer === 'string' ? data.answer : '',
      model: typeof data.model === 'string' ? data.model : '',
      sources: Array.isArray(data.sources) ? data.sources : [],
      notice: typeof data.notice === 'string' ? data.notice : '',
    })
  } catch (err) {
    const timedOut = err?.name === 'AbortError'
    console.error(`RAG proxy: ${timedOut ? 'timeout' : 'request failed'}`)
    return res
      .status(timedOut ? 504 : 502)
      .json({ error: timedOut ? 'The search service took too long to respond.' : 'The search service is unreachable.' })
  } finally {
    clearTimeout(timer)
  }
}
