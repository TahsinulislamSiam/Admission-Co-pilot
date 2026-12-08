/**
 * Input validation for the mock-test proxy routes. Pure functions: each returns
 * `{ value }` or `{ error: <code> }` so routes and tests share one source.
 */
export const MAX_STR = 200
export const MAX_ANSWERS = 200
export const MAX_CHAPTERS = 100

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)

/** Trimmed non-empty string within the length cap, else null. */
export function cleanStr(v) {
  if (typeof v !== 'string') return null
  const s = v.trim()
  return s && s.length <= MAX_STR ? s : null
}

const optStr = (v) => (v === undefined || v === null || v === '' ? { value: undefined } : cleanStr(v) ? { value: cleanStr(v) } : { error: true })

function chapterList(v) {
  if (v === undefined || v === null) return { value: [] }
  if (!Array.isArray(v) || v.length > MAX_CHAPTERS) return { error: true }
  const out = []
  for (const c of v) {
    const s = cleanStr(c)
    if (!s) return { error: true }
    out.push(s)
  }
  return { value: out }
}

const isCount = (n) => Number.isInteger(n) && n >= 1 && n <= 100
const isNeg = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1
export const isLetter = (v) => typeof v === 'string' && /^[A-Za-z]$/.test(v)

export function validateTestBody(b) {
  if (!isObj(b)) return { error: 'invalidInput' }
  const subject = cleanStr(b.subject)
  const paper = optStr(b.paper)
  const chapters = chapterList(b.chapters)
  if (!subject || paper.error || chapters.error || !isCount(b.count)) return { error: 'invalidInput' }
  const value = { subject, count: b.count }
  if (paper.value) value.paper = paper.value
  if (chapters.value.length) value.chapters = chapters.value
  if (b.seed !== undefined && b.seed !== null) {
    if (!Number.isInteger(b.seed)) return { error: 'invalidInput' }
    value.seed = b.seed
  }
  return { value }
}

function answerList(v, withChapter) {
  if (!Array.isArray(v) || v.length < 1 || v.length > MAX_ANSWERS) return { error: true }
  const out = []
  for (const a of v) {
    if (!isObj(a)) return { error: true }
    const id = cleanStr(a.document_id)
    if (!id) return { error: true }
    if (a.selected !== null && a.selected !== undefined && !isLetter(a.selected)) return { error: true }
    const item = { document_id: id, selected: a.selected ? a.selected.toUpperCase() : null }
    if (withChapter) {
      const ch = optStr(a.chapter)
      if (ch.error) return { error: true }
      item.chapter = ch.value ?? null
    }
    out.push(item)
  }
  return { value: out }
}

export function validateGradeBody(b) {
  if (!isObj(b)) return { error: 'invalidInput' }
  const answers = answerList(b.answers, false)
  const neg = b.negative_mark === undefined ? 0 : b.negative_mark
  if (answers.error || !isNeg(neg)) return { error: 'invalidInput' }
  return { value: { answers: answers.value, negative_mark: neg } }
}

export function validateAttemptBody(b) {
  if (!isObj(b)) return { error: 'invalidInput' }
  const subject = cleanStr(b.subject)
  const paper = optStr(b.paper)
  const chapters = chapterList(b.chapters)
  const answers = answerList(b.answers, true)
  const neg = b.negative_mark === undefined ? 0 : b.negative_mark
  const started = new Date(b.startedAt)
  const dur = b.durationSec === undefined ? 0 : b.durationSec
  if (
    !subject ||
    paper.error ||
    chapters.error ||
    answers.error ||
    !isNeg(neg) ||
    !['practice', 'exam'].includes(b.mode) ||
    !isCount(b.count) ||
    Number.isNaN(started.getTime()) ||
    !Number.isInteger(dur) ||
    dur < 0 ||
    dur > 86_400
  ) {
    return { error: 'invalidInput' }
  }
  return {
    value: {
      subject,
      paper: paper.value ?? null,
      chapters: chapters.value,
      mode: b.mode,
      count: b.count,
      negative_mark: neg,
      startedAt: started,
      durationSec: dur,
      answers: answers.value,
    },
  }
}

/** Question text for /explain: trimmed, 1-2000 chars. */
export function validateExplainBody(b) {
  if (!isObj(b) || typeof b.query !== 'string') return { error: 'invalidInput' }
  const q = b.query.trim()
  return q && q.length <= 2000 ? { value: { query: q, top_k: 3 } } : { error: 'invalidInput' }
}
