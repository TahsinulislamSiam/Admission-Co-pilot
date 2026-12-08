/**
 * QS World University Rankings for Bangladesh (public, no database).
 *
 *   GET /api/rankings/qs           newest edition, cached for a day
 *   GET /api/rankings/qs?refresh=1 bypass the cache (needs FEE_REFRESH_TOKEN in
 *                                  the x-fee-refresh-token header)
 *
 * The ranking section reads this instead of a hand-typed table, so positions stay
 * current without an admin editing anything.
 */
import { Router } from 'express'
import { getQsRankings } from '../lib/qsRankings.js'

/** Browsers may keep it for a while; the server refreshes at most daily. */
const CACHE_HEADERS = 'public, max-age=900, stale-while-revalidate=86400'

const canForce = (req) => {
  const token = process.env.FEE_REFRESH_TOKEN
  return Boolean(token) && req.get('x-fee-refresh-token') === token
}

export const createRankingsRouter = () => {
  const router = Router()

  router.get('/rankings/qs', async (req, res, next) => {
    try {
      const data = await getQsRankings({ force: req.query.refresh === '1' && canForce(req) })
      res.setHeader('Cache-Control', CACHE_HEADERS)
      return res.json(data)
    } catch (err) {
      return next(err)
    }
  })

  return router
}

export default createRankingsRouter
