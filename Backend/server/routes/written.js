/**
 * Written exam section (mounted at /api/written, every route needs a signed-in
 * user).
 *
 *   GET    /papers                     published papers + my submission status
 *   GET    /papers/:id                 one paper with its written questions
 *   POST   /papers/:id/submission      upload the answer sheet (raw PDF body)
 *   GET    /submissions                my submissions (admin: ?all=1 for every one)
 *   GET    /submissions/:id/file       download the PDF (owner or admin)
 *   DELETE /submissions/:id            withdraw my submission
 *   PATCH  /admin/submissions/:id      admin: marks, feedback, mark as reviewed
 *   POST   /admin/papers               admin: add a paper with its questions
 *
 * The answer sheet is uploaded as a raw `application/pdf` body, not JSON: it is
 * the file itself that is the answer. Only the first bytes are inspected (the
 * `%PDF-` signature) and the size is capped, so a mislabelled upload is rejected
 * before anything is stored.
 */
import { Router, raw } from 'express'
import { randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray } from 'drizzle-orm'
import { db, schema } from '../db/index.js'

const { writtenPapers, writtenQuestions, writtenSubmissions, writtenFiles, users } = schema

/** A scanned answer sheet is usually 1-3 MB; 8 MB is a generous ceiling. */
export const MAX_PDF_BYTES = 8 * 1024 * 1024

const fail = (res, status, message) => res.status(status).json({ message })
const clean = (v, max) => String(v ?? '').trim().slice(0, max)

/** A PDF must start with the `%PDF-` signature (allow a little leading junk). */
export const looksLikePdf = (buf) => {
  if (!buf || buf.length < 5) return false
  return buf.subarray(0, 1024).includes(Buffer.from('%PDF-'))
}

const paperSummary = (p, questions, submissions = []) => ({
  id: p.id,
  title: p.title,
  subject: p.subject,
  paper: p.paper,
  instructions: p.instructions,
  durationMin: p.durationMin,
  questionCount: questions.length,
  totalMarks: questions.reduce((sum, q) => sum + (q.marks ?? 0), 0),
  submission: submissions.find((s) => s.paperId === p.id) ?? null,
})

const submissionRow = (s) => ({
  id: s.id,
  paperId: s.paperId,
  userId: s.userId,
  status: s.status,
  fileName: s.fileName,
  fileSize: s.fileSize,
  note: s.note,
  marksAwarded: s.marksAwarded,
  maxMarks: s.maxMarks,
  feedback: s.feedback,
  reviewedAt: s.reviewedAt,
  createdAt: s.createdAt,
  updatedAt: s.updatedAt,
})

export const createWrittenRouter = (requireUser) => {
  const router = Router()

  // ---------------------------------------------------------------- students
  const mySubmissions = async (userId) =>
    (await db.select().from(writtenSubmissions).where(eq(writtenSubmissions.userId, userId))).map(
      submissionRow
    )

  router.get('/papers', requireUser(false), async (req, res) => {
    const papers = await db
      .select()
      .from(writtenPapers)
      .where(eq(writtenPapers.published, true))
      .orderBy(asc(writtenPapers.createdAt))

    const ids = papers.map((p) => p.id)
    const questions = ids.length
      ? await db.select().from(writtenQuestions).where(inArray(writtenQuestions.paperId, ids))
      : []
    const mine = await mySubmissions(req.user.id)

    res.json(
      papers.map((p) =>
        paperSummary(
          p,
          questions.filter((q) => q.paperId === p.id),
          mine
        )
      )
    )
  })

  router.get('/papers/:id', requireUser(false), async (req, res) => {
    const [paper] = await db.select().from(writtenPapers).where(eq(writtenPapers.id, req.params.id))
    if (!paper || !paper.published) return fail(res, 404, 'notFound')

    const questions = await db
      .select()
      .from(writtenQuestions)
      .where(eq(writtenQuestions.paperId, paper.id))
      .orderBy(asc(writtenQuestions.position))

    const mine = await mySubmissions(req.user.id)
    res.json({
      ...paperSummary(paper, questions, mine),
      questions: questions.map((q) => ({
        id: q.id,
        position: q.position,
        marks: q.marks,
        prompt: q.prompt,
        guidance: q.guidance,
      })),
    })
  })

  /**
   * Upload (or replace) the answer sheet for a paper. One PDF per paper: a new
   * upload overwrites the previous one so a student can fix a bad scan.
   */
  router.post(
    '/papers/:id/submission',
    requireUser(false),
    raw({ type: ['application/pdf', 'application/octet-stream'], limit: MAX_PDF_BYTES }),
    async (req, res) => {
      const [paper] = await db.select().from(writtenPapers).where(eq(writtenPapers.id, req.params.id))
      if (!paper || !paper.published) return fail(res, 404, 'notFound')

      const body = Buffer.isBuffer(req.body) ? req.body : null
      if (!body || body.length === 0) return fail(res, 400, 'fileRequired')
      if (body.length > MAX_PDF_BYTES) return fail(res, 413, 'fileTooLarge')
      if (!looksLikePdf(body)) return fail(res, 400, 'notAPdf')

      const fileName = clean(req.get('x-file-name'), 120) || `${paper.id}-answer.pdf`
      const note = clean(req.get('x-answer-note'), 500) || null
      const maxMarks = (
        await db.select().from(writtenQuestions).where(eq(writtenQuestions.paperId, paper.id))
      ).reduce((sum, q) => sum + (q.marks ?? 0), 0)

      const [existing] = await db
        .select()
        .from(writtenSubmissions)
        .where(
          and(eq(writtenSubmissions.paperId, paper.id), eq(writtenSubmissions.userId, req.user.id))
        )
        .orderBy(desc(writtenSubmissions.createdAt))

      let row
      if (existing) {
        // Replacing the sheet clears any previous review: the old marks no
        // longer describe what is stored.
        ;[row] = await db
          .update(writtenSubmissions)
          .set({
            status: 'uploaded',
            fileName,
            fileSize: body.length,
            note,
            maxMarks,
            marksAwarded: null,
            feedback: null,
            reviewedAt: null,
            reviewedBy: null,
            updatedAt: new Date(),
          })
          .where(eq(writtenSubmissions.id, existing.id))
          .returning()

        await db
          .insert(writtenFiles)
          .values({
            submissionId: row.id,
            mimeType: 'application/pdf',
            sizeBytes: body.length,
            data: body.toString('base64'),
          })
          .onConflictDoUpdate({
            target: writtenFiles.submissionId,
            set: { sizeBytes: body.length, data: body.toString('base64'), createdAt: new Date() },
          })
      } else {
        ;[row] = await db
          .insert(writtenSubmissions)
          .values({
            id: `ws-${randomUUID()}`,
            paperId: paper.id,
            userId: req.user.id,
            status: 'uploaded',
            fileName,
            fileSize: body.length,
            note,
            maxMarks,
          })
          .returning()

        await db.insert(writtenFiles).values({
          submissionId: row.id,
          mimeType: 'application/pdf',
          sizeBytes: body.length,
          data: body.toString('base64'),
        })
      }

      res.status(201).json(submissionRow(row))
    }
  )

  router.get('/submissions', requireUser(false), async (req, res) => {
    const wantsAll = req.query.all === '1'
    if (wantsAll && req.user.role !== 'admin') return fail(res, 403, 'forbidden')

    if (!wantsAll) return res.json(await mySubmissions(req.user.id))

    const rows = await db
      .select({
        submission: writtenSubmissions,
        paper: { id: writtenPapers.id, title: writtenPapers.title, subject: writtenPapers.subject },
        student: { id: users.id, name: users.name, nameEn: users.nameEn, email: users.email },
      })
      .from(writtenSubmissions)
      .innerJoin(writtenPapers, eq(writtenPapers.id, writtenSubmissions.paperId))
      .innerJoin(users, eq(users.id, writtenSubmissions.userId))
      .orderBy(desc(writtenSubmissions.createdAt))

    res.json(
      rows.map((r) => ({
        ...submissionRow(r.submission),
        paper: r.paper,
        student: r.student,
      }))
    )
  })

  /** The stored PDF, for its owner or an admin. */
  router.get('/submissions/:id/file', requireUser(false), async (req, res) => {
    const [submission] = await db
      .select()
      .from(writtenSubmissions)
      .where(eq(writtenSubmissions.id, req.params.id))
    if (!submission) return fail(res, 404, 'notFound')
    if (submission.userId !== req.user.id && req.user.role !== 'admin') return fail(res, 403, 'forbidden')

    const [file] = await db
      .select()
      .from(writtenFiles)
      .where(eq(writtenFiles.submissionId, submission.id))
    if (!file) return fail(res, 404, 'fileNotFound')

    const data = Buffer.from(file.data, 'base64')
    res.setHeader('Content-Type', file.mimeType || 'application/pdf')
    res.setHeader('Content-Length', String(data.length))
    res.setHeader('Content-Disposition', `inline; filename="${(submission.fileName || 'answer').replace(/"/g, '')}"`)
    res.setHeader('Cache-Control', 'private, no-store')
    return res.end(data)
  })

  router.delete('/submissions/:id', requireUser(false), async (req, res) => {
    const [submission] = await db
      .select()
      .from(writtenSubmissions)
      .where(eq(writtenSubmissions.id, req.params.id))
    if (!submission) return fail(res, 404, 'notFound')
    if (submission.userId !== req.user.id && req.user.role !== 'admin') return fail(res, 403, 'forbidden')

    await db.delete(writtenSubmissions).where(eq(writtenSubmissions.id, submission.id))
    res.json({ deleted: true })
  })

  // ------------------------------------------------------------------ admin
  router.patch('/admin/submissions/:id', requireUser(true), async (req, res) => {
    const body = req.body ?? {}
    const marks = body.marksAwarded === '' || body.marksAwarded == null ? null : Number(body.marksAwarded)
    if (marks != null && (!Number.isFinite(marks) || marks < 0)) return fail(res, 400, 'invalidMarks')

    const [row] = await db
      .update(writtenSubmissions)
      .set({
        marksAwarded: marks,
        feedback: clean(body.feedback, 2000) || null,
        status: body.status === 'uploaded' ? 'uploaded' : 'reviewed',
        reviewedAt: new Date(),
        reviewedBy: req.user.id,
        updatedAt: new Date(),
      })
      .where(eq(writtenSubmissions.id, req.params.id))
      .returning()
    if (!row) return fail(res, 404, 'notFound')
    res.json(submissionRow(row))
  })

  /** Add a paper together with its questions in one call. */
  router.post('/admin/papers', requireUser(true), async (req, res) => {
    const body = req.body ?? {}
    const title = clean(body.title, 160)
    const subject = clean(body.subject, 40).toLowerCase()
    if (!title || !subject) return fail(res, 400, 'titleAndSubjectRequired')

    const questions = Array.isArray(body.questions) ? body.questions : []
    const cleaned = questions
      .map((q, i) => ({
        id: `wq-${randomUUID()}`,
        position: i + 1,
        prompt: clean(q?.prompt, 2000),
        marks: Number.isFinite(Number(q?.marks)) && Number(q.marks) > 0 ? Math.round(Number(q.marks)) : 10,
        guidance: clean(q?.guidance, 500) || null,
      }))
      .filter((q) => q.prompt)
    if (!cleaned.length) return fail(res, 400, 'questionsRequired')

    const paperId = `wp-${randomUUID()}`
    const [paper] = await db
      .insert(writtenPapers)
      .values({
        id: paperId,
        title,
        subject,
        paper: clean(body.paper, 40) || null,
        instructions: clean(body.instructions, 1000) || null,
        durationMin: Number(body.durationMin) > 0 ? Math.round(Number(body.durationMin)) : null,
        published: body.published !== false,
      })
      .returning()

    await db.insert(writtenQuestions).values(cleaned.map((q) => ({ ...q, paperId })))
    res.status(201).json({ ...paper, questions: cleaned })
  })

  return router
}

export default createWrittenRouter
