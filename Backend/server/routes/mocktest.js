/**
 * Mock-test routes (mounted at /api/mocktest). Every route needs a signed-in
 * user and proxies the external question bank server-side: the bank token
 * never reaches the browser and upstream bodies are never forwarded.
 *
 *   GET  /catalog        subjects > papers > chapters (cached ~1 h)
 *   POST /test           build a question set (no answers)
 *   POST /grade          grade answers (practice-mode instant feedback)
 *   POST /attempts       grade + save a finished attempt
 *   GET  /attempts       history, stats and weak chapters
 *   GET  /attempts/:id   one stored attempt
 *   GET  /document/:id   full record (answer + solution) for review
 *   POST /explain        optional LLM explanation
 */
import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { and, desc, eq } from 'drizzle-orm'
import { db, schema } from '../db/index.js'
import { bankRequest, failureFor } from '../lib/questionBank.js'
import { computeStats, weakChapters } from '../lib/mocktestStats.js'
import {
  cleanStr,
  validateAttemptBody,
  validateExplainBody,
  validateGradeBody,
  validateTestBody,
} from '../lib/mocktestValidate.js'

const { mockAttempts } = schema
const CATALOG_TTL_MS = 60 * 60 * 1000
let catalogCache = { at: 0, data: null }

const fail = (res, status, message) => res.status(status).json({ message })

/** Run an upstream call; on failure answer with a generic code and return null. */
async function upstream(res, path, opts) {
  const r = await bankRequest(path, opts)
  if (r.status >= 200 && r.status < 300 && r.data) return r.data
  const f = failureFor(r.status)
  fail(res, f.status, f.message)
  return null
}

const attemptSummary = (a) => ({
  id: a.id,
  subject: a.subject,
  paper: a.paper,
  chapters: a.chapters,
  mode: a.mode,
  questionCount: a.questionCount,
  negativeMark: a.negativeMark,
  startedAt: a.startedAt,
  finishedAt: a.finishedAt,
  durationSec: a.durationSec,
  total: a.total,
  correct: a.correct,
  wrong: a.wrong,
  skipped: a.skipped,
  score: a.score,
  maxScore: a.maxScore,
  percentage: a.percentage,
})

/**
 * @param {import('express').RequestHandler} requireUser  session guard from routes/api.js
 * @param {import('express').RequestHandler} limiter      per-IP rate limit
 */
export function createMocktestRouter(requireUser, limiter) {
  const router = Router()
  router.use(requireUser(false))
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })

  router.get('/catalog', async (_req, res) => {
    if (catalogCache.data && Date.now() - catalogCache.at < CATALOG_TTL_MS) {
      res.setHeader('Cache-Control', 'private, max-age=3600')
      return res.json(catalogCache.data)
    }
    const data = await upstream(res, '/api/v1/catalog')
    if (!data) return undefined
    catalogCache = { at: Date.now(), data }
    res.setHeader('Cache-Control', 'private, max-age=3600')
    return res.json(data)
  })

  router.post('/test', limiter, async (req, res) => {
    const v = validateTestBody(req.body)
    if (v.error) return fail(res, 422, v.error)
    const data = await upstream(res, '/api/v1/test', { method: 'POST', body: v.value })
    return data ? res.json(data) : undefined
  })

  router.post('/grade', limiter, async (req, res) => {
    const v = validateGradeBody(req.body)
    if (v.error) return fail(res, 422, v.error)
    const data = await upstream(res, '/api/v1/test/grade', {
      method: 'POST',
      body: { answers: v.value.answers, negative_mark: v.value.negative_mark },
    })
    return data ? res.json(data) : undefined
  })

  router.post('/attempts', limiter, async (req, res) => {
    const v = validateAttemptBody(req.body)
    if (v.error) return fail(res, 422, v.error)
    const a = v.value
    const graded = await upstream(res, '/api/v1/test/grade', {
      method: 'POST',
      body: {
        answers: a.answers.map(({ document_id, selected }) => ({ document_id, selected })),
        negative_mark: a.negative_mark,
      },
    })
    if (!graded) return undefined

    const s = graded.summary
    const chapterOf = new Map(a.answers.map((x) => [x.document_id, x.chapter]))
    const items = graded.items.map((i) => ({
      document_id: i.document_id,
      selected: i.selected ?? null,
      status: i.status,
      chapter: chapterOf.get(i.document_id) ?? null,
    }))
    const id = randomUUID()
    await db.insert(mockAttempts).values({
      id,
      userId: req.user.id,
      subject: a.subject,
      paper: a.paper,
      chapters: a.chapters,
      mode: a.mode,
      questionCount: a.count,
      negativeMark: a.negative_mark,
      startedAt: a.startedAt,
      durationSec: a.durationSec,
      total: s.total,
      correct: s.correct,
      wrong: s.wrong,
      skipped: s.skipped,
      score: s.score,
      maxScore: s.max_score,
      percentage: s.percentage,
      items,
    })
    return res.status(201).json({ id, summary: s, items: graded.items })
  })

  router.get('/attempts', async (req, res) => {
    const rows = await db
      .select()
      .from(mockAttempts)
      .where(eq(mockAttempts.userId, req.user.id))
      .orderBy(desc(mockAttempts.finishedAt))
      .limit(500)
    return res.json({
      stats: computeStats(rows),
      weakChapters: weakChapters(rows),
      attempts: rows.slice(0, 50).map(attemptSummary),
    })
  })

  router.get('/attempts/:id', async (req, res) => {
    const [row] = await db
      .select()
      .from(mockAttempts)
      .where(and(eq(mockAttempts.id, String(req.params.id)), eq(mockAttempts.userId, req.user.id)))
    if (!row) return fail(res, 404, 'notFound')
    return res.json({ ...attemptSummary(row), items: row.items })
  })

  router.get('/document/:id', limiter, async (req, res) => {
    const id = cleanStr(String(req.params.id))
    if (!id) return fail(res, 422, 'invalidInput')
    const data = await upstream(res, `/api/v1/document/${encodeURIComponent(id)}`)
    return data ? res.json(data) : undefined
  })

  router.post('/explain', limiter, async (req, res) => {
    const v = validateExplainBody(req.body)
    if (v.error) return fail(res, 422, v.error)
    const data = await upstream(res, '/api/v1/chat', { method: 'POST', body: v.value })
    return data ? res.json({ answer: typeof data.answer === 'string' ? data.answer : '' }) : undefined
  })

  return router
}
