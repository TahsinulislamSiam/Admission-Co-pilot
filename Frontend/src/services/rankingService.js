import { api, normalizedError } from '@/lib/axios'

/** University rankings — read for everyone, write for admins. */
export const rankingService = {
  async list(category = 'all') {
    try {
      const { data } = await api.get('/rankings', {
        params: category && category !== 'all' ? { category } : undefined,
      })
      return data
    } catch (e) {
      throw normalizedError(e)
    }
  },

  /** QS World University Rankings for Bangladesh (read from QS by the server). */
  async qs() {
    try {
      const { data } = await api.get('/rankings/qs')
      return data
    } catch (e) {
      throw normalizedError(e)
    }
  },

  async create(payload) {
    try {
      const { data } = await api.post('/admin/rankings', payload)
      return data
    } catch (e) {
      throw normalizedError(e)
    }
  },

  async update(id, payload) {
    try {
      const { data } = await api.patch(`/admin/rankings/${id}`, payload)
      return data
    } catch (e) {
      throw normalizedError(e)
    }
  },

  async remove(id) {
    try {
      const { data } = await api.delete(`/admin/rankings/${id}`)
      return data
    } catch (e) {
      throw normalizedError(e)
    }
  },
}
