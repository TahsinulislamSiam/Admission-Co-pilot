/**
 * QS World University Rankings — Bangladesh slice.
 *
 * The ranking section must not depend on someone retyping positions, so this
 * module reads QS's own published ranking data instead:
 *
 *   1. find the node id of the live edition from the QS rankings page (the id
 *      changes with every edition, the page always links the current one)
 *   2. download that edition's ranking data file, keep the Bangladesh rows
 *   3. normalise them (rank band, score, profile link) and match them to our own
 *      university records so the page can show public/private and link through
 *
 * The result is cached for CACHE_TTL, so "auto update" means the feed is re-read
 * every day without anyone touching the app. Nothing is estimated: a university
 * without a published QS position simply does not appear.
 *
 * QS sits behind bot protection that blocks the AJAX ranking endpoint from a
 * server, but the per-edition data file is served as a plain static asset, so
 * that is what we read. If the discovery page itself is blocked, QS_RANKING_NID
 * (and optionally QS_RANKING_EDITION) keep the section working until it returns.
 */
import { privateUniversities } from '../../../Shared/fixtures/seed/privateUniversities.js'
import { publicUniversities } from '../../../Shared/fixtures/seed/publicUniversities.js'

export const CACHE_TTL = 24 * 60 * 60 * 1000
const NID_TTL = 7 * 24 * 60 * 60 * 1000
const FETCH_TIMEOUT = 25_000
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

export const QS_BASE = 'https://www.topuniversities.com'
export const RANKINGS_PAGE = `${QS_BASE}/world-university-rankings`
export const SOURCE_URL = `${RANKINGS_PAGE}?countries=bd`
export const COUNTRY = 'Bangladesh'

/** Edition node id used when discovery cannot reach QS (verified: 2027 edition). */
const PINNED_NID = process.env.QS_RANKING_NID || '4153156'
/** The edition that pinned id belongs to; replaced by the live page label when readable. */
const PINNED_EDITION = Number(process.env.QS_RANKING_EDITION) || 2027

/**
 * Reader renderer, used only to read the discovery page when QS challenges a
 * plain server fetch. Set QS_READER_URL='' to disable it.
 */
const readerBase = () =>
  process.env.QS_READER_URL === undefined ? 'https://r.jina.ai/' : process.env.QS_READER_URL

/** Per-edition data file: one file, every university in the world. */
export const dataFileUrl = (nid) => `${QS_BASE}/sites/default/files/qs-rankings-data/en/${nid}.txt`

// ------------------------------------------------------------------ parsing

export const stripTags = (s = '') =>
  String(s)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * QS writes a position as "=600" (equal 600th), "711-720" (band) or "1401+"
 * (open-ended). Return the label to show and the number to sort by.
 */
export const parseRank = (display) => {
  const raw = String(display ?? '').trim()
  if (!raw) return { label: null, sort: null }
  const band = /^(\d+)\s*[-–]\s*(\d+)$/.exec(raw)
  if (band) return { label: raw, sort: Number(band[1]), high: Number(band[2]) }
  const open = /^(\d+)\s*\+$/.exec(raw)
  if (open) return { label: raw, sort: Number(open[1]), high: null }
  const exact = /^=?\s*(\d+)$/.exec(raw)
  if (exact) return { label: raw, sort: Number(exact[1]), high: Number(exact[1]) }
  return { label: raw, sort: null }
}

const scoreOf = (raw) => {
  const n = Number.parseFloat(String(raw ?? ''))
  return Number.isFinite(n) ? n : null
}

/** The profile path is inside the title markup: <a href="/universities/…">. */
const pathOf = (title = '') => {
  const m = /href="(\/universities\/[^"]+)"/i.exec(String(title))
  return m ? m[1] : null
}

/** "Daffodil International University" → "daffodil international" (loose form). */
export const nameKey = (name = '') =>
  stripTags(name)
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(the|of|and|university|bangladesh)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Our records keyed by a loose name form, so QS spellings still find their row.
 */
const buildIndex = () => {
  const index = new Map()
  const add = (u, category) => {
    const names = [u.name?.en, u.shortName?.en, ...(Array.isArray(u.aliases) ? u.aliases : [])]
    for (const n of names) {
      const key = nameKey(n)
      if (key && !index.has(key)) index.set(key, { id: u.id, category, shortName: u.shortName?.en ?? null })
    }
  }
  for (const u of publicUniversities) add(u, 'public')
  for (const u of privateUniversities) add(u, 'private')
  return index
}

let index = null
const ourIndex = () => {
  if (!index) index = buildIndex()
  return index
}

/** Longest-prefix / containment match against our own universities. */
export const matchUniversity = (title) => {
  const map = ourIndex()
  const key = nameKey(title)
  if (!key) return null
  if (map.has(key)) return map.get(key)
  const words = key.split(' ')
  for (let size = words.length - 1; size >= 2; size -= 1) {
    const candidate = words.slice(0, size).join(' ')
    if (map.has(candidate)) return map.get(candidate)
  }
  for (const [k, v] of map) {
    if (k.length >= 8 && (key.startsWith(k) || key.includes(k))) return v
  }
  return null
}

/** Turn one QS row into the shape the ranking page renders. */
export const toRow = (node) => {
  const title = stripTags(node.title)
  if (!title) return null
  const rank = parseRank(node.rank_display)
  const match = matchUniversity(title)
  const path = pathOf(node.title)
  return {
    id: `qs-${node.nid || nameKey(title)}`,
    university: title.replace(/\.$/, ''),
    shortName: match?.shortName ?? null,
    universityId: match?.id ?? null,
    category: match?.category ?? null,
    city: node.city ? String(node.city) : null,
    country: node.country ? String(node.country) : COUNTRY,
    nationalRank: 0, // filled in by toRows
    qsRank: rank.sort,
    qsBand: rank.label,
    score: scoreOf(node.score),
    stars: node.stars ? Number(node.stars) || null : null,
    source: 'QS',
    sourceUrl: path ? `${QS_BASE}${path}` : SOURCE_URL,
  }
}

/** Data-file payload → rows, ordered the way QS orders them. */
export const toRows = (payload, country = COUNTRY) => {
  const rows = (Array.isArray(payload?.data) ? payload.data : [])
    .filter((n) => String(n.country ?? '').toLowerCase() === country.toLowerCase())
    .map(toRow)
    .filter(Boolean)
    .sort((a, b) => (a.qsRank ?? 1e9) - (b.qsRank ?? 1e9) || a.university.localeCompare(b.university))
  return rows.map((row, i) => ({ ...row, nationalRank: i + 1 }))
}

/** Every ranking node id mentioned on the rankings page, most likely first. */
export const candidateNids = (html = '') => {
  const found = [...String(html).matchAll(/nid[="':\s]{1,3}(\d{5,8})/g)].map((m) => m[1])
  return [...new Set(found)]
}

/** The edition label the site is currently showing ("World University Rankings 2027"). */
export const editionOf = (html = '') => {
  const m = /World University Rankings\s*(\d{4})/i.exec(String(html))
  return m ? Number(m[1]) : null
}

// ------------------------------------------------------------------ fetching

const fetchText = async (url, accept = 'application/json') => {
  const res = await fetch(url, {
    headers: { 'user-agent': UA, accept, 'accept-language': 'en-US,en;q=0.9' },
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
    redirect: 'follow',
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

/** Download one edition's data file and keep only our country's rows. */
const fetchEdition = async (nid) => {
  const payload = JSON.parse(await fetchText(dataFileUrl(nid)))
  const rows = toRows(payload)
  if (!rows.length) throw new Error('no rows for this country in the data file')
  return rows
}

/** Discovery page through a page renderer, for when QS challenges a plain fetch. */
const readViaRenderer = async () => {
  const base = readerBase()
  if (!base) throw new Error('no reader renderer configured')
  return fetchText(base + RANKINGS_PAGE, 'text/plain')
}

let nidCache = null // { at, nid, edition }

/**
 * Find the node id of the live edition. The rankings page lists a few ids (other
 * ranking tables share the markup), so each candidate is probed for Bangladesh
 * rows and the first that answers wins. When the page itself is blocked, fall
 * back to QS_RANKING_NID (or the pinned edition).
 */
export const discoverNid = async ({ force = false } = {}) => {
  if (!force && nidCache && Date.now() - nidCache.at < NID_TTL) return nidCache

  // Try QS directly, then through the reader: the page carries the live edition
  // id, which is what makes next year's edition pick itself up.
  let html = ''
  for (const read of [() => fetchText(RANKINGS_PAGE, 'text/html'), readViaRenderer]) {
    try {
      html = await read()
      if (candidateNids(html).length) break
    } catch {
      html = ''
    }
  }
  const edition = editionOf(html) ?? PINNED_EDITION

  for (const nid of candidateNids(html)) {
    try {
      const rows = await fetchEdition(nid)
      if (rows.length) {
        nidCache = { at: Date.now(), nid, edition }
        return nidCache
      }
    } catch {
      // not a ranking node: try the next id
    }
  }

  nidCache = { at: Date.now(), nid: process.env.QS_RANKING_NID || PINNED_NID, edition }
  return nidCache
}

const cache = new Map() // nid -> { at, data }

/**
 * QS World University Rankings for Bangladesh, newest edition the site offers.
 * @param {{ force?: boolean }} [opts] force ignores the daily cache
 */
export const getQsRankings = async (opts = {}) => {
  const { nid, edition } = await discoverNid({ force: opts.force })
  const hit = cache.get(nid)
  if (!opts.force && hit && Date.now() - hit.at < CACHE_TTL) return hit.data

  const label = edition ? `QS World University Rankings ${edition}` : 'QS World University Rankings'
  try {
    const rows = await fetchEdition(nid)
    const data = {
      source: 'qs',
      label,
      edition,
      rankingNid: nid,
      sourceUrl: SOURCE_URL,
      dataUrl: dataFileUrl(nid),
      country: COUNTRY,
      checkedAt: new Date().toISOString(),
      cacheTtlMs: CACHE_TTL,
      counts: {
        ranked: rows.length,
        matched: rows.filter((r) => r.category).length,
        unmatched: rows.filter((r) => !r.category).length,
      },
      results: rows,
      error: null,
      stale: false,
    }
    cache.set(nid, { at: Date.now(), data })
    return data
  } catch (err) {
    const stale = cache.get(nid)
    if (stale) return { ...stale.data, error: String(err.message ?? err), stale: true }
    return {
      source: 'qs',
      label,
      edition,
      rankingNid: nid,
      sourceUrl: SOURCE_URL,
      dataUrl: dataFileUrl(nid),
      country: COUNTRY,
      checkedAt: null,
      cacheTtlMs: CACHE_TTL,
      counts: { ranked: 0, matched: 0, unmatched: 0 },
      results: [],
      error: String(err.message ?? err),
      stale: false,
    }
  }
}

/** Test helper: drop cached rows, the discovered node id and the name index. */
export const clearQsCache = () => {
  cache.clear()
  nidCache = null
  index = null
}
