import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  FEE_SOURCES,
  clearFeeCache,
  getAllUniversityFees,
  getUniversityFees,
  toAmount,
  htmlToText,
  markdownToText,
  parseAiub,
  parseEwu,
  parseSeu,
  parseAust,
  parseDiu,
  parseUiu,
} from './universityFees.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const fixture = (id) => readFileSync(join(HERE, '__fixtures__', 'fees', `${id}.txt`), 'utf8')

/** Every fixture was captured from the real page, so these are regression tests. */
describe('parsers on captured pages', () => {
  it('reads AIUB per-credit rates and ignores the separate fee table', () => {
    const { programs } = parseAiub(fixture('aiub'))
    expect(programs.length).toBeGreaterThan(10)
    const cse = programs.find((p) => /Computer Science and Engineering/i.test(p.name))
    expect(cse.perCredit).toBe(8500)
    // "Admission Fee", "Lab Fee", … are not programmes
    expect(programs.some((p) => /\bfees?\b/i.test(p.name))).toBe(false)
    expect(programs.every((p) => p.perCredit >= 1000 && p.perCredit <= 25000)).toBe(true)
  })

  it('reads EWU per-credit rates without picking up year numbers', () => {
    const { programs } = parseEwu(fixture('ewu'))
    const bba = programs.find((p) => p.name === 'BBA')
    expect(bba.perCredit).toBe(6500)
    expect(programs.some((p) => p.perCredit === 2026)).toBe(false)
  })

  it('reads SEU credits, per-credit and programme totals', () => {
    const { programs } = parseSeu(fixture('seu'))
    const cse = programs.find((p) => /Computer Science & Engineering/i.test(p.name))
    expect(cse).toMatchObject({ perCredit: 5500, credits: 141, total: 842500 })
  })

  it('reads AUST totals written in lakh grouping (9,17,950)', () => {
    const { programs, summaryNote } = parseAust(fixture('aust'))
    const cse = programs.find((p) => p.name === 'CSE')
    expect(cse).toMatchObject({ total: 917950, admissionFee: 144100, semesterFee: 110550, years: 4 })
    expect(summaryNote).toMatch(/transport fee/i)
  })

  it('reads DIU labelled programme blocks', () => {
    const { programs } = parseDiu(fixture('diu'))
    const be = programs.find((p) => /Bachelor of Entrepreneurship/i.test(p.name))
    expect(be).toMatchObject({
      credits: 130,
      admissionFee: 68400,
      semesterFee: 65000,
      tuitionTotal: 414150,
      total: 781500,
    })
  })

  it('reads UIU rows where the amount has no thousands separators', () => {
    const { programs } = parseUiu(fixture('uiu'))
    const cse = programs.find((p) => p.name === 'BSCSE')
    expect(cse).toMatchObject({ credits: 141, perCredit: 6500, total: 1014500 })
  })
})

describe('number handling', () => {
  it('parses both grouping styles and rejects prose', () => {
    expect(toAmount('1,234,500')).toBe(1234500)
    expect(toAmount('9,17,950.00')).toBe(917950)
    expect(toAmount('6,500/=')).toBe(6500)
    expect(toAmount('')).toBeNull()
    expect(toAmount('n/a')).toBeNull()
  })

  it('keeps table rows on one line when flattening HTML', () => {
    const text = htmlToText('<table><tr><td>BBA</td><td>6,500</td></tr><tr><td>CSE</td><td>8,500</td></tr></table>')
    expect(text.split('\n')).toEqual(['BBA | 6,500 |', 'CSE | 8,500 |'])
  })

  it('flattens markdown tables', () => {
    const text = markdownToText('| A | B |\n| --- | --- |\n| BBA | 6,500 |')
    expect(text).toContain('BBA | 6,500')
  })
})

describe('source registry', () => {
  it('has an entry per shortlisted university, with a page to link to', () => {
    for (const id of ['nsu', 'brac', 'aust', 'aiub', 'ewu', 'uiu', 'iub', 'diu', 'bubt', 'seu']) {
      expect(FEE_SOURCES[id]).toBeTruthy()
      expect(FEE_SOURCES[id].url).toMatch(/^https:\/\//)
    }
  })
})

describe('getUniversityFees', () => {
  const realFetch = globalThis.fetch

  beforeEach(() => clearFeeCache())
  afterEach(() => {
    globalThis.fetch = realFetch
    vi.unstubAllEnvs()
  })

  it('marks a page whose other faculty tables only render in a browser as partial', async () => {
    globalThis.fetch = vi.fn(async () =>
      new Response(`Title: DIU
Markdown Content:
${fixture('diu')}`, { status: 200 })
    )
    const data = await getUniversityFees('diu')
    expect(data.status).toBe('partial')
    expect(data.programs.length).toBeGreaterThan(0)
    expect(data.note).toMatch(/Engineering, Science & IT and Health/i)
  })

  it('answers manual sources with a link and no invented numbers', async () => {
    const data = await getUniversityFees('nsu')
    expect(data.status).toBe('manual')
    expect(data.programs).toEqual([])
    expect(data.sourceUrl).toMatch(/northsouth\.edu/)
    expect(data.note).toMatch(/stored estimate/i)
  })

  it('reports a blocked page as unavailable instead of guessing', async () => {
    globalThis.fetch = vi.fn(async () => new Response('<html>Just a moment...</html>', { status: 200 }))
    const data = await getUniversityFees('aiub')
    expect(data.status).toBe('unavailable')
    expect(data.programs).toEqual([])
    expect(data.error).toBeTruthy()
  })

  it('caches a successful read and serves it again without a second request', async () => {
    const html = fixture('aiub')
    const fetchSpy = vi.fn(async () => new Response(`<table>${html.replace(/\n/g, '</td></tr><tr><td>')}</table>`))
    globalThis.fetch = fetchSpy
    const first = await getUniversityFees('aiub')
    const second = await getUniversityFees('aiub')
    expect(first.status).toBe('live')
    expect(second.checkedAt).toBe(first.checkedAt)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('serves the last good copy as stale when a refresh fails', async () => {
    const page = `<html><body><!-- ${'nav '.repeat(600)} --><table><tr><td>BBA</td><td>FBA</td><td>8,000</td></tr><tr><td>CSE</td><td>FST</td><td>8,500</td></tr></table></body></html>`
    globalThis.fetch = vi.fn(async () => new Response(page, { status: 200 }))
    const good = await getUniversityFees('aiub')
    expect(good.status).toBe('live')
    expect(good.programs).toHaveLength(2)

    globalThis.fetch = vi.fn(async () => new Response('boom', { status: 500 }))
    const stale = await getUniversityFees('aiub', { force: true })
    expect(stale.status).toBe('stale')
    expect(stale.programs).toEqual(good.programs)
  })

  it('summarises the whole registry, one status per university', async () => {
    globalThis.fetch = vi.fn(async () => new Response('nope', { status: 500 }))
    const all = await getAllUniversityFees()
    expect(all.fees).toHaveLength(Object.keys(FEE_SOURCES).length)
    expect(all.counts.manual).toBe(4)
    expect(all.counts.unavailable).toBe(6)
    expect(all.fees.every((f) => typeof f.status === 'string')).toBe(true)
  })
})
