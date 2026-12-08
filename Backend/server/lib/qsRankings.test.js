import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  clearQsCache,
  dataFileUrl,
  candidateNids,
  discoverNid,
  editionOf,
  getQsRankings,
  matchUniversity,
  parseRank,
  toRows,
} from './qsRankings.js'

const HERE = dirname(fileURLToPath(import.meta.url))
/** The 2027 edition data file, trimmed to the Bangladesh rows. */
const payload = JSON.parse(readFileSync(join(HERE, '__fixtures__', 'qs', 'bd-2027.txt'), 'utf8'))

/** A rankings page carrying the edition id and label, like the real one. */
const page = (nid = '4153156', year = 2027) =>
  `<html><body><p>World University Rankings ${year}</p>` +
  `<a href="/rankings/endpoint?nid=999999&x=1">other</a><a href="/x?nid=${nid}">this</a></body></html>`

const jsonResponse = (body) => new Response(JSON.stringify(body), { status: 200 })

describe('rank labels', () => {
  it('reads exact, banded and open-ended QS positions', () => {
    expect(parseRank('=600')).toMatchObject({ label: '=600', sort: 600 })
    expect(parseRank('711-720')).toMatchObject({ label: '711-720', sort: 711, high: 720 })
    expect(parseRank('1401+')).toMatchObject({ label: '1401+', sort: 1401, high: null })
    expect(parseRank('')).toMatchObject({ label: null, sort: null })
  })

  it('reads the edition label and every node id on the page', () => {
    expect(editionOf(page())).toBe(2027)
    expect(editionOf('<p>World University Rankings 2028</p>')).toBe(2028)
    expect(candidateNids(page())).toEqual(['999999', '4153156'])
  })
})

describe('rows from the QS data file', () => {
  const rows = toRows(payload)

  it('keeps only Bangladesh and orders by QS position', () => {
    expect(rows.length).toBe(13)
    expect(rows.every((r) => r.country === 'Bangladesh')).toBe(true)
    expect(rows[0]).toMatchObject({ university: 'University of Dhaka', qsBand: '=600', qsRank: 600, score: 28.3 })
    expect(rows.map((r) => r.nationalRank)).toEqual(rows.map((_r, i) => i + 1))
  })

  it('matches our own records so the page can show public/private', () => {
    const du = rows.find((r) => r.university === 'University of Dhaka')
    expect(du).toMatchObject({ category: 'public', universityId: 'du' })
    const diu = rows.find((r) => /Daffodil/.test(r.university))
    expect(diu).toMatchObject({ category: 'private', universityId: 'diu' })
    // A university we do not carry stays unmatched rather than being guessed
    const bau = rows.find((r) => /Agricultural/.test(r.university))
    expect(bau.category).toBeNull()
  })

  it('builds a profile link from the title markup', () => {
    const du = rows.find((r) => r.university === 'University of Dhaka')
    expect(du.sourceUrl).toMatch(/^https:\/\/www\.topuniversities\.com\/universities\//)
  })

  it('ignores names it cannot place', () => {
    expect(matchUniversity('Some University of Nowhere')).toBeNull()
    expect(matchUniversity('North South University')).toMatchObject({ id: 'nsu', category: 'private' })
  })
})

describe('getQsRankings', () => {
  const realFetch = globalThis.fetch

  beforeEach(() => clearQsCache())
  afterEach(() => {
    globalThis.fetch = realFetch
    vi.unstubAllEnvs()
  })

  it('discovers the edition id from the page and reads its data file', async () => {
    const calls = []
    globalThis.fetch = vi.fn(async (url) => {
      calls.push(String(url))
      if (String(url).includes('world-university-rankings')) return new Response(page(), { status: 200 })
      if (String(url).includes('en/4153156.txt')) return jsonResponse(payload)
      return new Response('nope', { status: 404 })
    })

    const data = await getQsRankings()
    expect(data.label).toBe('QS World University Rankings 2027')
    expect(data.results).toHaveLength(13)
    expect(data.counts.matched).toBe(12)
    expect(calls[0]).toContain('world-university-rankings')
    expect(calls.some((u) => u.includes(dataFileUrl('4153156')))).toBe(true)
  })

  it('serves the cached copy on the next call', async () => {
    const fetchSpy = vi.fn(async (url) =>
      String(url).includes('world-university-rankings') ? new Response(page(), { status: 200 }) : jsonResponse(payload)
    )
    globalThis.fetch = fetchSpy
    const first = await getQsRankings()
    const before = fetchSpy.mock.calls.length
    const second = await getQsRankings()
    expect(second.checkedAt).toBe(first.checkedAt)
    expect(fetchSpy.mock.calls.length).toBe(before)
  })

  it('falls back to the pinned edition when the QS page is blocked', async () => {
    vi.stubEnv('QS_READER_URL', '') // no renderer either
    globalThis.fetch = vi.fn(async (url) =>
      String(url).includes('world-university-rankings')
        ? new Response('Just a moment...', { status: 403 })
        : jsonResponse(payload)
    )
    const data = await getQsRankings()
    expect(data.edition).toBe(2027)
    expect(data.results).toHaveLength(13)
  })

  it('reports a failure with no invented rows when the data file is unreachable', async () => {
    vi.stubEnv('QS_READER_URL', '')
    globalThis.fetch = vi.fn(async () => new Response('blocked', { status: 403 }))
    const data = await getQsRankings()
    expect(data.results).toEqual([])
    expect(data.error).toBeTruthy()
    expect(data.checkedAt).toBeNull()
  })

  it('caches the discovered id for a week', async () => {
    globalThis.fetch = vi.fn(async (url) =>
      String(url).includes('world-university-rankings') ? new Response(page(), { status: 200 }) : jsonResponse(payload)
    )
    const a = await discoverNid()
    const b = await discoverNid()
    expect(b).toBe(a)
  })
})
