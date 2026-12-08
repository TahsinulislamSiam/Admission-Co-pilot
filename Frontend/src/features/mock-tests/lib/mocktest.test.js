import { describe, it, expect } from 'vitest'
import {
  splitMath,
  buildAttemptPayload,
  chaptersFor,
  availableCount,
  clampCount,
  filterReview,
  paletteState,
  remainingSec,
  sessionCounts,
  defaultMinutes,
} from './mocktest'

describe('splitMath', () => {
  it('splits inline and display math from Bengali text', () => {
    expect(splitMath('বলের মাত্রা $[MLT^{-2}]$ কত?')).toEqual([
      { type: 'text', value: 'বলের মাত্রা ' },
      { type: 'math', value: '[MLT^{-2}]', display: false },
      { type: 'text', value: ' কত?' },
    ])
    expect(splitMath('$$x^2$$')[0]).toMatchObject({ type: 'math', display: true })
  })
  it('leaves unmatched or escaped dollars as text', () => {
    expect(splitMath('price $5')).toEqual([{ type: 'text', value: 'price $5' }])
    expect(splitMath(String.raw`cost \$5 and \$6`)).toEqual([{ type: 'text', value: 'cost $5 and $6' }])
    expect(splitMath('')).toEqual([])
    expect(splitMath(null)).toEqual([])
  })
})

const session = {
  config: { subject: 'S', paper: 'P', chapters: ['c'], mode: 'exam', requested: 3, negativeMark: 0.25 },
  startedAt: 1_000_000,
  questions: [
    { document_id: 'a', chapter: 'c1' },
    { document_id: 'b', chapter: 'c2' },
    { document_id: 'c', chapter: 'c2' },
  ],
  answers: { a: 'B', b: 'D' },
  flags: { b: true },
}

describe('session helpers', () => {
  it('computes palette state and counts', () => {
    expect(paletteState(session, 0)).toBe('answered')
    expect(paletteState(session, 1)).toBe('flagged')
    expect(paletteState(session, 2)).toBe('unanswered')
    expect(sessionCounts(session)).toEqual({ total: 3, answered: 2, unanswered: 1, flagged: 1 })
  })
  it('builds the attempt payload with nulls for skipped questions', () => {
    const p = buildAttemptPayload(session, 1_090_400)
    expect(p.answers).toEqual([
      { document_id: 'a', selected: 'B', chapter: 'c1' },
      { document_id: 'b', selected: 'D', chapter: 'c2' },
      { document_id: 'c', selected: null, chapter: 'c2' },
    ])
    expect(p).toMatchObject({ mode: 'exam', count: 3, negative_mark: 0.25, durationSec: 90 })
    expect(buildAttemptPayload({ ...session, config: { ...session.config, mode: 'practice' } }).negative_mark).toBe(0)
  })
  it('counts down to zero, never negative', () => {
    expect(remainingSec(10_000, 4_500)).toBe(6)
    expect(remainingSec(10_000, 20_000)).toBe(0)
    expect(defaultMinutes(30)).toBe(30)
  })
})

describe('setup helpers', () => {
  const catalog = {
    subjects: [
      {
        subject: 'S',
        papers: [
          { paper: 'P1', chapters: [{ chapter: 'x', count: 5 }, { chapter: 'y', count: 3 }] },
          { paper: 'P2', chapters: [{ chapter: 'x', count: 2 }] },
        ],
      },
    ],
  }
  it('merges chapters across papers or filters by paper', () => {
    expect(chaptersFor(catalog, 'S', '')).toEqual([{ chapter: 'x', count: 7 }, { chapter: 'y', count: 3 }])
    expect(chaptersFor(catalog, 'S', 'P2')).toEqual([{ chapter: 'x', count: 2 }])
    expect(chaptersFor(catalog, 'nope', '')).toEqual([])
  })
  it('counts available questions for a selection', () => {
    const list = chaptersFor(catalog, 'S', '')
    expect(availableCount(list, [])).toBe(10)
    expect(availableCount(list, ['y'])).toBe(3)
  })
  it('clamps custom counts to 1-100', () => {
    expect(clampCount('150')).toBe(100)
    expect(clampCount('0')).toBe(1)
    expect(clampCount('abc', 20)).toBe(20)
    expect(clampCount('12.7')).toBe(12)
  })
  it('filters review items', () => {
    const items = [{ status: 'correct' }, { status: 'wrong' }, { status: 'skipped' }]
    expect(filterReview(items, 'all')).toHaveLength(3)
    expect(filterReview(items, 'wrong')).toEqual([{ status: 'wrong' }])
    expect(filterReview(items, 'skipped')).toEqual([{ status: 'skipped' }])
  })
})
