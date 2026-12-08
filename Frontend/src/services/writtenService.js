import { api, normalizedError } from '@/lib/axios'
import { useAuthStore } from '@/store/authStore'

/** Written exam section: papers, PDF answer sheets and admin review. */
export const writtenService = {
  async papers() {
    try {
      const { data } = await api.get('/written/papers')
      return data
    } catch (e) {
      throw normalizedError(e)
    }
  },

  async paper(id) {
    try {
      const { data } = await api.get(`/written/papers/${id}`)
      return data
    } catch (e) {
      throw normalizedError(e)
    }
  },

  /**
   * Upload the answer sheet for a paper. The file itself is the body, so this
   * bypasses axios' JSON handling and posts the bytes straight to the API.
   */
  async upload(paperId, file, note = '') {
    const token = useAuthStore.getState().token
    const res = await fetch(`/api/written/papers/${paperId}/submission`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/pdf',
        'x-file-name': file.name || 'answer.pdf',
        ...(note ? { 'x-answer-note': note } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: file,
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      const err = new Error(body?.message || 'serverError')
      err.status = res.status
      throw err
    }
    return body
  },

  async submissions({ all = false } = {}) {
    try {
      const { data } = await api.get('/written/submissions', { params: all ? { all: 1 } : undefined })
      return data
    } catch (e) {
      throw normalizedError(e)
    }
  },

  async remove(id) {
    try {
      const { data } = await api.delete(`/written/submissions/${id}`)
      return data
    } catch (e) {
      throw normalizedError(e)
    }
  },

  /** Admin: reopen / mark and comment on a submitted sheet. */
  async review(id, payload) {
    try {
      const { data } = await api.patch(`/written/admin/submissions/${id}`, payload)
      return data
    } catch (e) {
      throw normalizedError(e)
    }
  },

  /**
   * Open a stored PDF in a new tab. The endpoint needs the bearer token, so the
   * file is fetched as a blob and handed to the browser as an object URL.
   */
  async openFile(id) {
    const token = useAuthStore.getState().token
    const res = await fetch(`/api/written/submissions/${id}/file`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!res.ok) throw new Error('fileUnavailable')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener')
    // Give the new tab time to load before releasing the blob.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  },
}

export default writtenService
