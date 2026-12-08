import { describe, it, expect } from 'vitest'
import {
  validateTestBody,
  validateGradeBody,
  validateAttemptBody,
  validateExplainBody,
} from './mocktestValidate.js'
import { computeStats, weakChapters } from './mocktestStats.js'
import { failureFor } from './questionBank.js'
import { mockBank } from './questionBankMock.js'

describe('validateTestBody', () => {
  it('accepts a minimal body and trims strings', () => {
    expect(validateTestBody({ subject: '  রসায়ন ', count: 10 }).value).toEqual({ subject: 'রসায়ন', count: 10 })
  })
  it('keeps optional paper, chapters and seed', () => {
    const v = validateTestBody({ subject: 's', paper: 'p', chapters: ['a', 'b'], count: 5, seed: 7 }).value
    expect(v).toEqual({ subject: 's', paper: 'p', chapters: ['a', 'b'], count: 5, seed: 7 })
  })
  it.each([
    [{ count: 10 }],
    [{ subject: 's', count: 0 }],
    [{ subject: 's', count: 101 }],
    [{ subject: 's', count: 1.5 }],
    [{ subject: 'x'.repeat(201), count: 5 }],
    [{ subject: 's', count: 5, chapters: ['ok', ''] }],
    [{ subject: 's', count: 5, chapters: 'a' }],
    [{ subject: 's', count: 5, seed: 'x' }],
    [null],
  ])('rejects %j', (body) => {
    expect(validateTestBody(body).error).toBe('invalidInput')
  })
})

describe('validateGradeBody', () => {
  it('normalises letters and defaults negative_mark', () => {
    const v = validateGradeBody({ answers: [{ document_id: 'a', selected: 'b' }, { document_id: 'c', selected: null }] })
    expect(v.value).toEqual({
      answers: [{ document_id: 'a', selected: 'B' }, { document_id: 'c', selected: null }],
      negative_mark: 0,
    })
  })
  it('rejects bad answers', () => {
    expect(validateGradeBody({ answers: [] }).error).toBeTruthy()
    expect(validateGradeBody({ answers: [{ document_id: 'a', selected: 'AB' }] }).error).toBeTruthy()
    expect(validateGradeBody({ answers: [{ document_id: '', selected: 'A' }] }).error).toBeTruthy()
    expect(validateGradeBody({ answers: [{ document_id: 'a', selected: 'A' }], negative_mark: 2 }).error).toBeTruthy()
    const many = Array.from({ length: 201 }, (_, i) => ({ document_id: `d${i}`, selected: null }))
    expect(validateGradeBody({ answers: many }).error).toBeTruthy()
  })
})

describe('validateAttemptBody', () => {
  const ok = {
    subject: 's',
    chapters: ['c'],
    mode: 'exam',
    count: 2,
    negative_mark: 0.25,
    startedAt: '2026-01-01T00:00:00Z',
    durationSec: 120,
    answers: [{ document_id: 'a', selected: 'A', chapter: 'c' }],
  }
  it('accepts a valid attempt', () => {
    const v = validateAttemptBody(ok).value
    expect(v.mode).toBe('exam')
    expect(v.startedAt).toBeInstanceOf(Date)
    expect(v.answers[0].chapter).toBe('c')
  })
  it('rejects bad mode, date and duration', () => {
    expect(validateAttemptBody({ ...ok, mode: 'x' }).error).toBeTruthy()
    expect(validateAttemptBody({ ...ok, startedAt: 'nope' }).error).toBeTruthy()
    expect(validateAttemptBody({ ...ok, durationSec: -1 }).error).toBeTruthy()
  })
})

describe('validateExplainBody', () => {
  it('bounds the query', () => {
    expect(validateExplainBody({ query: ' hi ' }).value.query).toBe('hi')
    expect(validateExplainBody({ query: '' }).error).toBeTruthy()
    expect(validateExplainBody({ query: 'a'.repeat(2001) }).error).toBeTruthy()
  })
})

describe('stats helpers', () => {
  const rows = [
    { subject: 'S', paper: 'P', chapters: ['b', 'a'], mode: 'exam', percentage: 40, items: [
      { chapter: 'a', status: 'correct' }, { chapter: 'a', status: 'wrong' }, { chapter: 'a', status: 'wrong' },
      { chapter: 'b', status: 'correct' }, { chapter: 'b', status: 'correct' }, { chapter: 'b', status: 'skipped' },
    ] },
    { subject: 'S', paper: 'P', chapters: ['a', 'b'], mode: 'exam', percentage: 72.5, items: [] },
    { subject: 'S', paper: 'P', chapters: ['a'], mode: 'practice', percentage: 10, items: [{ chapter: 'z', status: 'wrong' }] },
  ]
  it('counts distinct setups, attempts and best score', () => {
    expect(computeStats(rows)).toEqual({ tests: 2, attempts: 3, bestPercentage: 72.5 })
    expect(computeStats([])).toEqual({ tests: 0, attempts: 0, bestPercentage: null })
  })
  it('ranks weak chapters lowest accuracy first and skips tiny samples', () => {
    const w = weakChapters(rows)
    expect(w.map((x) => x.chapter)).toEqual(['a', 'b'])
    expect(w[0].accuracy).toBeCloseTo(33.3, 1)
  })
})

describe('upstream failure mapping', () => {
  it('never exposes auth failures as such', () => {
    expect(failureFor(401)).toEqual({ status: 500, message: 'bankNotConfigured' })
    expect(failureFor(404).message).toBe('noQuestions')
    expect(failureFor(429).status).toBe(429)
    expect(failureFor(504).message).toBe('bankTimeout')
    expect(failureFor(0).status).toBe(502)
  })
})

describe('mock bank fixture', () => {
  it('serves questions without answers and grades them', () => {
    const t = mockBank('/api/v1/test', 'POST', { subject: 'পদার্থবিজ্ঞান', count: 10 }).data
    expect(t.questions.length).toBeGreaterThan(0)
    expect(t.questions.every((q) => !('correct_answer' in q) && !('solution' in q))).toBe(true)
    expect(t.questions.some((q) => q.options.E)).toBe(true)
    const g = mockBank('/api/v1/test/grade', 'POST', {
      answers: [{ document_id: 'mock-phy-1', selected: 'B' }, { document_id: 'mock-phy-2', selected: 'A' }, { document_id: 'mock-phy-3', selected: null }],
      negative_mark: 0.25,
    }).data
    expect(g.summary).toMatchObject({ correct: 1, wrong: 1, skipped: 1, score: 0.75 })
    expect(g.items[1].solution).toBeNull()
  })
})
