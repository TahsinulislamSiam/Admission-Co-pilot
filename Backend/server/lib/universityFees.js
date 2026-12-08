/**
 * Live fee check for private universities.
 *
 * The curated dataset (Shared/fixtures/seed/private.json) carries *estimated*
 * total-degree cost ranges that go stale as soon as a university revises its fee
 * schedule. This module fetches each university's own published fee page, pulls
 * the programme-level numbers out of it, and serves them with a `checkedAt`
 * timestamp so the UI can show how fresh a figure is.
 *
 * Ground rules (they keep the feature honest):
 *   - Only numbers we can actually read off the university's own page are
 *     reported. Nothing is estimated, interpolated or guessed here.
 *   - A source we cannot fetch (bot challenge, JS-only page, dead host) reports
 *     `status: 'unavailable'` or `'manual'`; the UI then falls back to the
 *     stored estimate and links to the official page.
 *   - Pages are cached in memory for CACHE_TTL. A failed refresh serves the last
 *     good copy instead of blanking the panel.
 *
 * Nothing here is beautiful to look at — it is a set of small, explicit parsers,
 * one per site, each validated against a captured fixture in ./__fixtures__.
 */

/** How long a fetched page is reused before we go back to the university. */
export const CACHE_TTL = 6 * 60 * 60 * 1000
const DIRECT_TIMEOUT = 15_000
const READER_TIMEOUT = 35_000
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

/**
 * Reader renderer for sites that answer plain fetch with a JS bot challenge.
 * Point FEE_READER_URL at a self-hosted equivalent to keep the traffic in-house;
 * set FEE_READER_URL='' to disable it and lose those sources.
 */
const readerBase = () =>
  process.env.FEE_READER_URL === undefined ? 'https://r.jina.ai/' : process.env.FEE_READER_URL

// ------------------------------------------------------------------ numbers

/**
 * Parse a money string the way Bangladeshi (12,34,500) and Western (1,234,500)
 * pages both write it. Returns null for anything that is not a plain amount.
 */
export const toAmount = (raw) => {
  const s = String(raw ?? '')
    .replace(/[^\d.,]/g, '')
    .trim()
  if (!s) return null
  const cleaned = /^\d{1,3}(?:,\d{2,3})*(?:\.\d+)?$/.test(s) ? s.replace(/,/g, '') : s.replace(/[^\d.]/g, '')
  const n = Number.parseFloat(cleaned)
  return Number.isFinite(n) ? Math.round(n) : null
}

/** Per-credit tuition sits in this band; anything else is a different kind of fee. */
const isPerCredit = (n) => n != null && n >= 1000 && n <= 25_000
/** A whole degree costs more than this. */
const isTotal = (n) => n != null && n >= 100_000 && n <= 6_000_000
/** One semester / admission-time payment. */
const isSemester = (n) => n != null && n >= 20_000 && n < 400_000

// ------------------------------------------------------------------- to text

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }

export const decodeEntities = (s = '') =>
  String(s).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, code) => {
    if (code[0] === '#') {
      const hex = code[1] === 'x' || code[1] === 'X'
      const n = Number.parseInt(hex ? code.slice(2) : code.slice(1), hex ? 16 : 10)
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : m
    }
    return ENTITIES[code.toLowerCase()] ?? m
  })

/**
 * Flatten a page to line-per-row text, keeping table cell boundaries as `|`.
 * Parsers below work on this, so the same code reads a rendered page (markdown
 * from the reader) and a raw HTML table.
 */
export const htmlToText = (html = '') => {
  const stripped = String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
  return decodeEntities(
    stripped
      // Source line breaks inside a cell are noise: a table row is one line.
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/<\/(?:td|th)>/gi, ' | ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:tr|p|div|li|h[1-6]|table)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\|\s*/g, ' | ').trim())
    .filter(Boolean)
    .join('\n')
}

/** Markdown tables (from the reader) become `|`-separated lines too. */
export const markdownToText = (md = '') =>
  String(md)
    .split('\n')
    .map((line) =>
      line
        .replace(/^\s*\|/, '')
        .replace(/\|\s*$/, '')
        .replace(/\s*\|\s*/g, ' | ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\*\*/g, '')
        .replace(/(^|\s)\*(\s|$)/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .trim()
    )
    .filter((line) => line && !/^[-=_\s|]+$/.test(line) && !/^[-*+]\s+\[/.test(line))
    .join('\n')

const cells = (line) =>
  line
    .split('|')
    .map((c) => c.trim())
    .filter(Boolean)
const amounts = (line) => {
  const out = []
  for (const m of String(line).matchAll(/\b\d{1,3}(?:,\d{2,3})+(?:\.\d+)?\b|\b\d{4,9}\b/g)) {
    const n = toAmount(m[0])
    if (n != null) out.push(n)
  }
  return out
}

/** Cells that hold a bare amount (tables group digits, so anything with , works too). */
const isAmountCell = (cell) => /^[\d][\d,.]*(?:\s*\/=\s*|\s*\/?-?)?$/.test(String(cell).trim())

/** A published money figure: grouped digits (6,500) possibly with a /= suffix. */
const isMoneyCell = (cell) => /^\d{1,3}(?:,\d{3})+(?:\.\d+)?\s*(?:\/=\s*|\/-\s*|Tk\.?\s*)?$/i.test(String(cell).trim())

/**
 * The money figure in a table row, preferring a properly grouped one so stray
 * numbers (a year, a seat count) are never mistaken for a fee.
 */
const moneyInRow = (cols) => {
  for (let i = cols.length - 1; i >= 0; i -= 1) {
    if (isMoneyCell(cols[i])) return { value: toAmount(cols[i]), index: i }
  }
  return null
}

/**
 * The programme name in a table row: the last text cell before the first money
 * cell. Works for the "Faculty | Programme | Amount" shape most of these pages
 * use without hard-coding column positions.
 */
const nameBeforeAmount = (cols) => {
  const at = cols.findIndex(isAmountCell)
  const before = (at === -1 ? cols : cols.slice(0, at)).filter((c) => /[A-Za-z]{2}/.test(c))
  return before.length ? before[before.length - 1] : null
}

/** Same idea for rows where the name comes first and money trails behind. */
const nameFirst = (cols) => cols.find((c) => /[A-Za-z]{3}/.test(c) && !/\d{1,3}(?:,\d{3})/.test(c)) ?? null

/** Clean a programme name for display. */
const program = (name, extra = {}) => {
  const clean = String(name || '')
    .replace(/\s*\(([^)]*)\)\s*$/, '')
    .replace(/\s+/g, ' ')
    .replace(/^[-–—:.\s]+|[-–—:.\s]+$/g, '')
    .trim()
  return clean.length >= 2 ? { name: clean, ...extra } : null
}

// ---------------------------------------------------------------- parsers
// Each parser takes page text and returns { programs, summaryNote }.

/** A programme row, not a fee schedule line ("Admission Fee", "Lab Fee", …). */
const isProgramRow = (name) => /[A-Za-z]{2}/.test(name) && !/\bfees?\b|charge|waiver|deposit|per credit|tuition/i.test(name)

/** AIUB — "Degree Programs | Faculty | Tuition Fee per credit hour". */
export const parseAiub = (text) => {
  const programs = []
  for (const line of String(text).split('\n')) {
    const cols = cells(line)
    if (cols.length < 2) continue
    const money = moneyInRow(cols)
    if (!money || !isPerCredit(money.value)) continue
    const p = nameFirst(cols)
    const entry = p ? program(p, { perCredit: money.value }) : null
    if (entry && isProgramRow(entry.name) && !/degree programs?/i.test(entry.name)) programs.push(entry)
  }
  const note = /Effective from FALL[\d\s-]+/i.exec(text)?.[0]?.trim() ?? null
  return { programs: dedupePrograms(programs), summaryNote: note ? `Per-credit rates ${note.toLowerCase()}` : null }
}

/** EWU — faculty | programme | tuition per credit, for students admitted Spring 2026 on. */
export const parseEwu = (text) => {
  const programs = []
  for (const line of String(text).split('\n')) {
    const cols = cells(line)
    if (cols.length < 2) continue
    const money = moneyInRow(cols)
    if (!money || !isPerCredit(money.value)) continue
    const name = nameBeforeAmount(cols)
    const entry = name ? program(name, { perCredit: money.value }) : null
    if (entry && isProgramRow(entry.name) && !/name of/i.test(entry.name)) programs.push(entry)
  }
  const admitted = /students admitted in ([^.]{3,60})/i.exec(text)?.[1]?.trim() ?? null
  return { programs: dedupePrograms(programs), summaryNote: admitted ? `For students admitted in ${admitted}` : null }
}

/**
 * SEU — programme | credits | tuition per credit | total tuition | … | approx total.
 * The richest table we parse: it also gives the credit load and the degree total.
 */
export const parseSeu = (text) => {
  const programs = []
  for (const line of String(text).split('\n')) {
    const cols = cells(line)
    if (cols.length < 5) continue
    const nums = cols.map(toAmount)
    const perCredit = nums.find(isPerCredit) ?? null
    const credits = nums.find((n) => n != null && n >= 60 && n <= 220) ?? null
    const totals = nums.filter(isTotal)
    const total = totals.length ? Math.max(...totals) : null
    if (perCredit == null || total == null) continue
    const name = nameFirst(cols)
    const p = name ? program(name, { perCredit, total, credits }) : null
    if (p && !/per credit|tuition per|program name|total tuition/i.test(p.name)) programs.push(p)
  }
  return { programs: dedupePrograms(programs), summaryNote: null }
}

/** AUST — "CSE- 4 years (8 semesters)1,44,100.00 1,10,550.00 9,17,950.00". */
export const parseAust = (text) => {
  const programs = []
  for (const line of String(text).split('\n')) {
    const code = /^([A-Z]{2,8})\s*-/.exec(line.trim())?.[1]
    if (!code) continue
    const nums = amounts(line)
    if (nums.length < 2) continue
    const total = Math.max(...nums)
    if (!isTotal(total)) continue
    const other = nums.filter((n) => n !== total)
    const p = program(code, {
      total,
      admissionFee: isSemester(other[0]) ? other[0] : null,
      semesterFee: isSemester(other[1]) ? other[1] : null,
      years: /(\d)\s*years?/i.exec(line)?.[1] ? Number(/(\d)\s*years?/i.exec(line)[1]) : null,
    })
    if (p) programs.push(p)
  }
  const extra = /additional Transportation Fee of Tk\.?\s*([\d,]+)/i.exec(text)
  return {
    programs: dedupePrograms(programs),
    summaryNote: extra
      ? `Totals exclude the Tk ${extra[1]} transport fee charged at admission and every semester.`
      : null,
  }
}

/**
 * DIU — one block per programme:
 *   Credit Hours: 130 / Payable During Admission 68,400 / Average Semester Fees
 *   65,000 / Total Tuition Fees 414,150 / Total Program Fees 781,500
 */
export const parseDiu = (text) => {
  const programs = []
  const lines = String(text).split('\n').map((l) => l.trim()).filter(Boolean)
  const field = (name) => new RegExp(`^${name}\\s*:?\\s*([\\d,]+)\\s*$`, 'i')
  const creditRe = field('Credit Hours')
  const admissionRe = field('Payable During Admission')
  const semesterRe = field('Average Semester Fees')
  const tuitionRe = field('Total Tuition Fees')
  const programRe = field('Total Program Fees')

  let current = null
  const flush = () => {
    if (!current) return
    const p = program(current.name, {
      credits: current.credits ?? null,
      admissionFee: current.admissionFee ?? null,
      semesterFee: current.semesterFee ?? null,
      tuitionTotal: current.tuitionTotal ?? null,
      total: current.total ?? null,
    })
    if (p && current.total != null) programs.push(p)
    current = null
  }

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    const credits = creditRe.exec(line)
    if (credits) {
      flush()
      const prev = lines[i - 1] ?? ''
      current = /[A-Za-z]{3}/.test(prev) && prev.length < 90 ? { name: prev, credits: toAmount(credits[1]) } : null
      continue
    }
    if (!current) continue
    const set = (re, key) => {
      const m = re.exec(line)
      if (m) current[key] = toAmount(m[1])
      return Boolean(m)
    }
    if (set(admissionRe, 'admissionFee')) continue
    if (set(semesterRe, 'semesterFee')) continue
    if (set(tuitionRe, 'tuitionTotal')) continue
    if (set(programRe, 'total')) continue
  }
  flush()

  const totalCredits = programs.length ? Math.max(...programs.map((p) => p.credits ?? 0)) : null
  return {
    programs: dedupePrograms(programs),
    summaryNote: totalCredits
      ? 'Programme totals include all academic fees; the per-credit rate is not published as a single figure.'
      : null,
  }
}

/**
 * UIU — "BBA 125 6500 12 Trimester Tk 5,14,000 Tk 7,12,250 Tk 9,10,500":
 * programme, total credits, per-credit fee, trimesters, then the 50% / 25% /
 * no-waiver totals. The last amount is what a student pays without a waiver.
 */
export const parseUiu = (text) => {
  const programs = []
  const row = /^([A-Za-z][A-Za-z&.,'’/\s()-]{1,60}?)\s+(\d{2,3})\s+(\d{4,5})\s+(\d{1,2})\s+(?:Trimester|Semester|Year)\b/i
  for (const line of String(text).split('\n')) {
    const m = row.exec(line.trim())
    if (!m) continue
    const perCredit = toAmount(m[3])
    if (!isPerCredit(perCredit)) continue
    const totals = amounts(line.slice(m[0].length)).filter(isTotal)
    const p = program(m[1], {
      credits: toAmount(m[2]),
      perCredit,
      total: totals.length ? Math.max(...totals) : null,
    })
    if (p) programs.push(p)
  }
  return {
    programs: dedupePrograms(programs),
    summaryNote: 'Totals shown are the no-waiver column; a 25% or 50% waiver lowers them.',
  }
}

/** Keep the first row per programme name, then keep only priced rows. */
export const dedupePrograms = (list) => {
  const seen = new Map()
  for (const p of list) {
    if (!p || !p.name) continue
    const key = p.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    if (!key || seen.has(key)) continue
    seen.set(key, p)
  }
  return [...seen.values()].slice(0, 40)
}

// ----------------------------------------------------------------- sources

const direct = (url) => async () => {
  const res = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml', 'accept-language': 'en-US,en;q=0.9' },
    signal: AbortSignal.timeout(DIRECT_TIMEOUT),
    redirect: 'follow',
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const html = await res.text()
  if (html.length < 2000 || /One moment, please|Just a moment\.\.\./i.test(html)) {
    throw new Error('page is a bot challenge, not the fee table')
  }
  return { text: htmlToText(html), via: 'direct' }
}

const reader = (url) => async () => {
  const base = readerBase()
  if (!base) throw new Error('no reader renderer configured')
  const res = await fetch(base + url, {
    headers: { 'user-agent': UA, accept: 'text/plain' },
    signal: AbortSignal.timeout(READER_TIMEOUT),
    redirect: 'follow',
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const md = await res.text()
  if (/Just a moment|Enable JavaScript|Target URL returned error|Page Not Found|^Title: Not Found/m.test(md.slice(0, 400))) {
    throw new Error('renderer could not reach the fee page')
  }
  return { text: markdownToText(md), via: 'reader' }
}

/**
 * One entry per university id. Universities we can read get `fetchPage` +
 * `parser`; the rest are `manual`, which the UI renders as "open the official
 * page" next to the stored estimate.
 */
export const FEE_SOURCES = {
  aiub: {
    label: 'AIUB',
    url: 'https://english.aiub.edu/tuition-fee',
    fetchPage: direct('https://english.aiub.edu/tuition-fee'),
    parser: parseAiub,
  },
  ewu: {
    label: 'East West University',
    url: 'https://www.ewubd.edu/undergraduate-tuition-fees',
    fetchPage: direct('https://www.ewubd.edu/undergraduate-tuition-fees'),
    parser: parseEwu,
  },
  seu: {
    label: 'Southeast University',
    url: 'https://seu.edu.bd/tuitions-fees',
    fetchPage: direct('https://seu.edu.bd/tuitions-fees'),
    parser: parseSeu,
  },
  aust: {
    label: 'AUST',
    url: 'https://admission.aust.edu/fee-structure-engg-arch/',
    fetchPage: reader('https://admission.aust.edu/fee-structure-engg-arch/'),
    parser: parseAust,
  },
  diu: {
    label: 'Daffodil International University',
    url: 'https://daffodilvarsity.edu.bd/tuition-fees',
    fetchPage: reader('https://daffodilvarsity.edu.bd/tuition-fees'),
    parser: parseDiu,
    // The page reveals one faculty table at a time and builds the rest in the
    // browser, so only Business & Entrepreneurship is ever readable here. The
    // Engineering/Science/Health tables carry the higher totals used by the
    // curated 9–12 lakh band, hence `partial` rather than `live`.
    partial: true,
    partialNote:
      'Only the Business & Entrepreneurship table appears in the page text; DIU builds its Engineering, Science & IT and Health faculty tables in the browser, so the higher programme totals are not readable here.',
  },
  uiu: {
    label: 'United International University',
    url: 'https://www.uiu.ac.bd/admission/tuition-fees-payment-policies/tuition-fees-waiver/',
    fetchPage: reader('https://www.uiu.ac.bd/admission/tuition-fees-payment-policies/tuition-fees-waiver/'),
    parser: parseUiu,
  },
  nsu: {
    label: 'North South University',
    url: 'https://www.northsouth.edu/admissions/tuition-fees/',
    manual: true,
    note: 'The site blocks automated readers, so this figure is the stored estimate — open the official page for the current schedule.',
  },
  brac: {
    label: 'BRAC University',
    url: 'https://www.bracu.ac.bd/admissions/tuition-and-fees',
    manual: true,
    note: 'The site blocks automated readers, so this figure is the stored estimate — open the official page for the current schedule.',
  },
  iub: {
    label: 'Independent University, Bangladesh',
    url: 'https://www.iub.edu.bd/tuition-fees/',
    manual: true,
    note: 'The fee page did not respond to automated readers, so this figure is the stored estimate — open the official page for the current schedule.',
  },
  bubt: {
    label: 'Bangladesh University of Business and Technology',
    url: 'https://www.bubt.edu.bd/',
    manual: true,
    note: 'The site blocks automated readers, so this figure is the stored estimate — open the official page for the current schedule.',
  },
}

// ------------------------------------------------------------------ caching

const cache = new Map() // id -> { at, data }
const inflight = new Map() // id -> Promise

const summarise = (programs) => {
  const perCredit = programs.map((p) => p.perCredit).filter((n) => isPerCredit(n))
  const totals = programs.map((p) => p.total).filter((n) => isTotal(n))
  return {
    programCount: programs.length,
    perCreditMin: perCredit.length ? Math.min(...perCredit) : null,
    perCreditMax: perCredit.length ? Math.max(...perCredit) : null,
    totalMin: totals.length ? Math.min(...totals) : null,
    totalMax: totals.length ? Math.max(...totals) : null,
  }
}

const readOne = async (id) => {
  const source = FEE_SOURCES[id]
  if (!source) throw new Error(`unknown source ${id}`)
  if (source.manual) {
    return {
      id,
      status: 'manual',
      label: source.label,
      sourceUrl: source.url,
      checkedAt: null,
      currency: 'BDT',
      programs: [],
      summary: summarise([]),
      note: source.note ?? null,
      error: null,
    }
  }

  try {
    const { text, via } = await source.fetchPage()
    const { programs, summaryNote } = source.parser(text)
    const data = {
      id,
      status: source.partial ? 'partial' : programs.length ? 'live' : 'empty',
      label: source.label,
      sourceUrl: source.url,
      checkedAt: new Date().toISOString(),
      via,
      currency: 'BDT',
      programs,
      summary: summarise(programs),
      note: programs.length && source.partial ? source.partialNote : summaryNote,
      error: programs.length ? null : 'no program fees found on the page',
    }
    cache.set(id, { at: Date.now(), data })
    return data
  } catch (err) {
    // Serve the last good copy, marked as such, rather than nothing.
    const stale = cache.get(id)
    if (stale && stale.data.programs.length) {
      return { ...stale.data, status: 'stale', error: String(err.message ?? err) }
    }
    return {
      id,
      status: 'unavailable',
      label: source.label,
      sourceUrl: source.url,
      checkedAt: null,
      currency: 'BDT',
      programs: [],
      summary: summarise([]),
      note: 'The fee page could not be read just now — use the stored estimate below or open the official page.',
      error: String(err.message ?? err),
    }
  }
}

/** De-duplicate concurrent refreshes so a burst of page loads opens one fetch. */
const refresh = (id) => {
  const existing = inflight.get(id)
  if (existing) return existing
  const promise = readOne(id).finally(() => inflight.delete(id))
  inflight.set(id, promise)
  return promise
}

/**
 * Fees for one university.
 * @param {string} id university id (aiub, nsu, …)
 * @param {{ force?: boolean }} [opts] force ignores the cache (admin refresh)
 */
export const getUniversityFees = async (id, opts = {}) => {
  const hit = cache.get(id)
  if (!opts.force && hit && Date.now() - hit.at < CACHE_TTL) return hit.data
  return refresh(id)
}

/**
 * Fees for every known university. Each source is independent, so one slow site
 * never holds up the rest; failures come back with their own status.
 */
export const getAllUniversityFees = async (opts = {}) => {
  const ids = Object.keys(FEE_SOURCES)
  const settled = await Promise.allSettled(ids.map((id) => getUniversityFees(id, opts)))
  const fees = settled.map((s, i) =>
    s.status === 'fulfilled'
      ? s.value
      : {
          id: ids[i],
          status: 'unavailable',
          label: FEE_SOURCES[ids[i]].label,
          sourceUrl: FEE_SOURCES[ids[i]].url,
          checkedAt: null,
          currency: 'BDT',
          programs: [],
          summary: summarise([]),
          note: 'The fee page could not be read just now.',
          error: String(s.reason?.message ?? s.reason),
        }
  )
  return {
    checkedAt: new Date().toISOString(),
    cacheTtlMs: CACHE_TTL,
    readerEnabled: Boolean(readerBase()),
    counts: {
      live: fees.filter((f) => f.status === 'live').length,
      partial: fees.filter((f) => f.status === 'partial').length,
      manual: fees.filter((f) => f.status === 'manual').length,
      unavailable: fees.filter((f) => f.status === 'unavailable' || f.status === 'empty').length,
    },
    fees,
  }
}

/** Test helper: drop every cached page. */
export const clearFeeCache = () => {
  cache.clear()
  inflight.clear()
}
