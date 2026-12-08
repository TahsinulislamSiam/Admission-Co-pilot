/**
 * MSW handlers for the written exam section (demo mode).
 *
 * The real endpoints live in Backend/server/routes/written.js. Here the answer
 * "sheet" never leaves the browser: the uploaded PDF is kept in memory as a data
 * URL so the student flow (upload → status → admin review) behaves the same.
 */
import { http, HttpResponse } from 'msw'
import db, { persistDb } from '@/mocks/db'

const ok = (data, status = 200) => HttpResponse.json(data, { status })
const fail = (status, message) => HttpResponse.json({ message }, { status })

const token = (request) => (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')

/** Demo users are mirrored from the seeded list; the store keeps the real token. */
const currentUser = (request) => {
  const t = token(request)
  if (!t) return null
  // The mock db only knows the demo accounts; any other token is a signed-in user
  // registered in the browser, so mirror the student profile.
  return db.users.find((u) => u.token === t) ?? { id: 'me', role: 'student', email: 'you@example.com' }
}

const paperSummary = (paper, questions, mine) => ({
  id: paper.id,
  title: paper.title,
  subject: paper.subject,
  paper: paper.paper ?? null,
  instructions: paper.instructions ?? null,
  durationMin: paper.durationMin ?? null,
  questionCount: questions.length,
  totalMarks: questions.reduce((sum, q) => sum + (q.marks ?? 0), 0),
  submission: mine.find((s) => s.paperId === paper.id) ?? null,
})

export const writtenHandlers = [
  http.get('/api/written/papers', ({ request }) => {
    const user = currentUser(request)
    if (!user) return fail(401, 'unauthorized')
    const mine = (db.writtenSubmissions ?? []).filter((s) => s.userId === user.id)
    return ok(
      (db.writtenPapers ?? [])
        .filter((p) => p.published !== false)
        .map((p) =>
          paperSummary(
            p,
            (db.writtenQuestions ?? []).filter((q) => q.paperId === p.id),
            mine
          )
        )
    )
  }),

  http.get('/api/written/papers/:id', ({ request, params }) => {
    const user = currentUser(request)
    if (!user) return fail(401, 'unauthorized')
    const paper = (db.writtenPapers ?? []).find((p) => p.id === params.id)
    if (!paper || paper.published === false) return fail(404, 'notFound')

    const questions = (db.writtenQuestions ?? [])
      .filter((q) => q.paperId === paper.id)
      .sort((a, b) => a.position - b.position)
    const mine = (db.writtenSubmissions ?? []).filter((s) => s.userId === user.id)
    return ok({
      ...paperSummary(paper, questions, mine),
      questions: questions.map(({ id, position, marks, prompt, guidance }) => ({
        id,
        position,
        marks,
        prompt,
        guidance,
      })),
    })
  }),

  http.post('/api/written/papers/:id/submission', async ({ request, params }) => {
    const user = currentUser(request)
    if (!user) return fail(401, 'unauthorized')
    const paper = (db.writtenPapers ?? []).find((p) => p.id === params.id)
    if (!paper || paper.published === false) return fail(404, 'notFound')

    const bytes = new Uint8Array(await request.arrayBuffer())
    if (!bytes.length) return fail(400, 'fileRequired')
    const head = new TextDecoder().decode(bytes.slice(0, 1024))
    if (!head.includes('%PDF-')) return fail(400, 'notAPdf')

    const questions = (db.writtenQuestions ?? []).filter((q) => q.paperId === paper.id)
    const maxMarks = questions.reduce((sum, q) => sum + (q.marks ?? 0), 0)
    const fileName = request.headers.get('x-file-name') || `${paper.id}-answer.pdf`
    const note = request.headers.get('x-answer-note') || null

    db.writtenSubmissions = db.writtenSubmissions ?? []
    const index = db.writtenSubmissions.findIndex(
      (s) => s.paperId === paper.id && s.userId === user.id
    )

    const row = {
      id: index === -1 ? `ws-${Date.now()}` : db.writtenSubmissions[index].id,
      paperId: paper.id,
      userId: user.id,
      status: 'uploaded',
      fileName,
      fileSize: bytes.length,
      note,
      marksAwarded: null,
      maxMarks,
      feedback: null,
      reviewedAt: null,
      createdAt: index === -1 ? new Date().toISOString() : db.writtenSubmissions[index].createdAt,
      updatedAt: new Date().toISOString(),
    }
    if (index === -1) db.writtenSubmissions.unshift(row)
    else db.writtenSubmissions[index] = row
    persistDb()
    return ok(row, 201)
  }),

  http.get('/api/written/submissions', ({ request }) => {
    const user = currentUser(request)
    if (!user) return fail(401, 'unauthorized')
    const url = new URL(request.url)
    const all = url.searchParams.get('all') === '1'
    if (all && user.role !== 'admin') return fail(403, 'forbidden')

    const rows = all
      ? db.writtenSubmissions ?? []
      : (db.writtenSubmissions ?? []).filter((s) => s.userId === user.id)
    if (!all) return ok(rows)

    return ok(
      rows.map((s) => ({
        ...s,
        paper: (db.writtenPapers ?? []).find((p) => p.id === s.paperId),
        student: db.users.find((u) => u.id === s.userId) ?? {
          id: s.userId,
          name: 'You',
          email: 'you@example.com',
        },
      }))
    )
  }),

  http.patch('/api/written/admin/submissions/:id', async ({ request, params }) => {
    const user = currentUser(request)
    if (!user || user.role !== 'admin') return fail(403, 'forbidden')
    const body = await request.json()
    const rows = db.writtenSubmissions ?? []
    const index = rows.findIndex((s) => s.id === params.id)
    if (index === -1) return fail(404, 'notFound')
    rows[index] = {
      ...rows[index],
      marksAwarded: body.marksAwarded === '' || body.marksAwarded == null ? null : Number(body.marksAwarded),
      feedback: body.feedback || null,
      status: 'reviewed',
      reviewedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    db.writtenSubmissions = rows
    persistDb()
    return ok(rows[index])
  }),

  http.delete('/api/written/submissions/:id', ({ request, params }) => {
    const user = currentUser(request)
    if (!user) return fail(401, 'unauthorized')
    const rows = db.writtenSubmissions ?? []
    const row = rows.find((s) => s.id === params.id)
    if (!row) return fail(404, 'notFound')
    if (row.userId !== user.id && user.role !== 'admin') return fail(403, 'forbidden')
    db.writtenSubmissions = rows.filter((s) => s.id !== params.id)
    persistDb()
    return ok({ deleted: true })
  }),

  // The stored sheet in demo mode is not served; the UI falls back gracefully.
  http.get('/api/written/submissions/:id/file', () => fail(404, 'fileNotFound')),
]

export default writtenHandlers
