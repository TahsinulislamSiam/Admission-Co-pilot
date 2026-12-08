/** Pure helpers for the question-bank mock tests (unit-tested). */

/**
 * Split text into plain and LaTeX parts. `$$…$$` is display math, `$…$` inline.
 * An unmatched `$` stays plain text, and an escaped `\$` is a literal dollar.
 */
export function splitMath(text) {
  const src = String(text ?? '')
  const parts = []
  const re = /\$\$([\s\S]+?)\$\$|(?<!\\)\$([^$\n]+?)(?<!\\)\$/g
  let last = 0
  let m
  while ((m = re.exec(src))) {
    if (m.index > last) parts.push({ type: 'text', value: src.slice(last, m.index) })
    parts.push({ type: 'math', value: (m[1] ?? m[2]).trim(), display: m[1] !== undefined })
    last = m.index + m[0].length
  }
  if (last < src.length) parts.push({ type: 'text', value: src.slice(last) })
  return parts.map((p) => (p.type === 'text' ? { ...p, value: p.value.replace(/\\\$/g, '$') } : p))
}

/** Default exam time: one minute per question. */
export const defaultMinutes = (count) => Math.max(1, Math.round(count))

/** Seconds left until `deadline` (epoch ms); never negative. */
export const remainingSec = (deadline, now = Date.now()) => Math.max(0, Math.ceil((deadline - now) / 1000))

/** Palette state of question `i` in a running session. */
export function paletteState(session, i) {
  const q = session.questions[i]
  if (session.flags?.[q.document_id]) return 'flagged'
  return session.answers?.[q.document_id] ? 'answered' : 'unanswered'
}

/** Counts for the palette / submit confirmation. */
export function sessionCounts(session) {
  const total = session.questions.length
  const answered = session.questions.filter((q) => session.answers?.[q.document_id]).length
  const flagged = session.questions.filter((q) => session.flags?.[q.document_id]).length
  return { total, answered, unanswered: total - answered, flagged }
}

/** Body for POST /mocktest/attempts. */
export function buildAttemptPayload(session, now = Date.now()) {
  const { config } = session
  return {
    subject: config.subject,
    paper: config.paper || undefined,
    chapters: config.chapters,
    mode: config.mode,
    count: config.requested,
    negative_mark: config.mode === 'exam' ? config.negativeMark : 0,
    startedAt: new Date(session.startedAt).toISOString(),
    durationSec: Math.min(86_400, Math.max(0, Math.round((now - session.startedAt) / 1000))),
    answers: session.questions.map((q) => ({
      document_id: q.document_id,
      selected: session.answers?.[q.document_id] ?? null,
      chapter: q.chapter || undefined,
    })),
  }
}

/** Review filter: 'all' | 'wrong' | 'skipped'. */
export const filterReview = (items, filter) =>
  filter === 'all' ? items : items.filter((i) => i.status === filter)

/** Chapters offered for a subject/paper, merged by name (paper '' = both papers). */
export function chaptersFor(catalog, subject, paper) {
  const s = catalog?.subjects?.find((x) => x.subject === subject)
  if (!s) return []
  const map = new Map()
  for (const p of s.papers) {
    if (paper && p.paper !== paper) continue
    for (const c of p.chapters) map.set(c.chapter, (map.get(c.chapter) || 0) + c.count)
  }
  return [...map].map(([chapter, count]) => ({ chapter, count }))
}

/** Questions available for the current selection ([] chapters = every chapter). */
export function availableCount(chapterList, selected) {
  const pick = selected.length ? chapterList.filter((c) => selected.includes(c.chapter)) : chapterList
  return pick.reduce((n, c) => n + c.count, 0)
}

/** Clamp a custom question count to 1-100 (NaN -> fallback). */
export function clampCount(value, fallback = 20) {
  const n = Math.floor(Number(value))
  if (!Number.isFinite(n)) return fallback
  return Math.min(100, Math.max(1, n))
}
