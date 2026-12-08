/**
 * Live fee check for private universities.
 *
 *   GET /api/universities/private/fees        every source at once
 *   GET /api/universities/private/fees/:id    one university
 *   GET /api/universities/private/:id/fees    same, as a sub-resource of the record
 *
 * Public and database-free on purpose: costs are public information, and the
 * page must still answer when Postgres is not configured. Responses are cached
 * server-side for universityFees.CACHE_TTL; add `?refresh=1` together with the
 * FEE_REFRESH_TOKEN header to bypass the cache (used by the capture script and
 * by an admin who needs a fresh read).
 */
import { Router } from 'express'
import { FEE_SOURCES, getAllUniversityFees, getUniversityFees } from '../lib/universityFees.js'

/** Cache for the browser/CDN, kept well under the server-side TTL. */
const CACHE_HEADERS = 'public, max-age=300, stale-while-revalidate=3600'

const canForce = (req) => {
  const token = process.env.FEE_REFRESH_TOKEN
  if (!token) return false
  return req.get('x-fee-refresh-token') === token
}

export const createFeesRouter = () => {
  const router = Router()

  const send = (res, body, status = 200) => {
    res.setHeader('Cache-Control', CACHE_HEADERS)
    res.status(status).json(body)
  }

  const one = async (req, res, next) => {
    const id = String(req.params.id || '').toLowerCase()
    if (!FEE_SOURCES[id]) return res.status(404).json({ message: 'notFound' })
    try {
      const force = req.query.refresh === '1' && canForce(req)
      const data = await getUniversityFees(id, { force })
      res.setHeader('Cache-Control', CACHE_HEADERS)
      return res.json(data)
    } catch (err) {
      return next(err)
    }
  }

  router.get('/universities/private/fees', async (req, res, next) => {
    try {
      const force = req.query.refresh === '1' && canForce(req)
      const data = await getAllUniversityFees({ force })
      return send(res, data)
    } catch (err) {
      return next(err)
    }
  })

  router.get('/universities/private/fees/:id', one)
  router.get('/universities/private/:id/fees', one)

  return router
}

export default createFeesRouter
