/**
 * Question search via the server-side RAG proxy (POST /api/rag).
 * The browser never talks to the RAG API directly and holds no token.
 */

/** Client timeout: the first request after idle can be slow (model cold start). */
export const RAG_CLIENT_TIMEOUT_MS = 60_000

/**
 * @typedef {Object} RagDocument
 * @property {string} document_id
 * @property {string} question
 * @property {Record<string,string>} options
 * @property {string} correct_answer
 * @property {string|null} solution
 * @property {boolean} solution_available
 * @property {string} subject
 * @property {string} paper
 * @property {string} chapter
 * @property {string} language
 *
 * @typedef {{ rank: number, score: number, document: RagDocument }} RagSource
 * @typedef {{ answer: string, model: string, sources: RagSource[], notice: string }} RagResponse
 */

export const ragService = {
  /**
   * @param {{ query: string, topK?: number, signal?: AbortSignal }} args
   * @returns {Promise<RagResponse>}
   * @throws {{ kind: 'timeout'|'network'|'invalid'|'rate'|'config'|'server' }}
   */
  async ask({ query, topK = 3, signal }) {
    const base = import.meta.env.VITE_API_BASE_URL || '/api'
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort('timeout'), RAG_CLIENT_TIMEOUT_MS)
    signal?.addEventListener('abort', () => controller.abort('client'))

    let res
    try {
      res = await fetch(`${base}/rag`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, top_k: topK }),
        signal: controller.signal,
      })
    } catch (e) {
      throw { kind: controller.signal.reason === 'timeout' ? 'timeout' : 'network', cause: e }
    } finally {
      clearTimeout(timer)
    }

    if (!res.ok) {
      const kind =
        res.status === 422 ? 'invalid' : res.status === 429 ? 'rate' : res.status === 500 ? 'config' : 'server'
      throw { kind, status: res.status }
    }
    try {
      return await res.json()
    } catch {
      throw { kind: 'server', status: res.status }
    }
  },
}
