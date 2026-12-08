/**
 * Database-backed API: auth, profile and universities. Same paths and response
 * shapes as the MSW mocks in src/mocks/handlers.js, so the UI needs no changes.
 */
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { randomBytes, randomUUID } from 'node:crypto'
import { and, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm'
import { db, schema } from '../db/index.js'
import { getNews, getPapers } from '../lib/news.js'

const { users, sessions, universities, videos, messages, professors, rankings } = schema
const router = Router()

const fail = (res, status, message) => res.status(status).json({ message })
const normalizeEmail = (v) => String(v ?? '').trim().toLowerCase()

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  nameEn: u.nameEn,
  email: u.email,
  role: u.role,
  createdAt: u.createdAt,
  profile: u.profile,
})

async function startSession(user) {
  const token = randomBytes(32).toString('hex')
  await db.insert(sessions).values({ token, userId: user.id })
  return { user: publicUser(user), token }
}

/** Attach req.user from the bearer token, or leave it undefined. */
async function loadUser(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.token, token))
  return row?.user ?? null
}

export const requireUser = (admin) => async (req, res, next) => {
  req.user = await loadUser(req)
  if (!req.user) return fail(res, 401, 'unauthorized')
  if (admin && req.user.role !== 'admin') return fail(res, 403, 'forbidden')
  return next()
}

// Express 5 forwards rejected promises to the error handler, so no try/catch.

// ------------------------------------------------------------------ auth
router.post('/auth/login', async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const [user] = await db.select().from(users).where(eq(users.email, email))
  if (!user) return fail(res, 404, 'userNotFound')
  if (!bcrypt.compareSync(String(req.body?.password ?? ''), user.passwordHash)) {
    return fail(res, 401, 'invalidCredentials')
  }
  res.json(await startSession(user))
})

router.post('/auth/register', async (req, res) => {
  const body = req.body ?? {}
  const email = normalizeEmail(body.email)
  if (!email) return fail(res, 400, 'emailRequired')
  if (!body.password || String(body.password).length < 6) return fail(res, 400, 'passwordTooShort')
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email))
  if (exists) return fail(res, 409, 'emailExists')

  const [user] = await db
    .insert(users)
    .values({
      id: `u-${randomUUID()}`,
      email,
      name: body.name || email,
      nameEn: body.name || email,
      passwordHash: bcrypt.hashSync(String(body.password), 10),
      role: 'student',
      profile: {
        sscGpa: body.sscGpa ?? null,
        hscGpa: body.hscGpa ?? null,
        group: body.group ?? null,
        budget: null,
        preferredSubjects: [],
        preferredCities: [],
        needsHostel: false,
        phone: '',
      },
    })
    .returning()
  res.json(await startSession(user))
})

router.post('/auth/forgot-password', async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email))
  if (!user) return fail(res, 404, 'userNotFound')
  res.json({ sent: true })
})

router.get('/auth/me', requireUser(false), (req, res) => res.json(publicUser(req.user)))

router.patch('/users/me/profile', requireUser(false), async (req, res) => {
  const body = req.body ?? {}
  const { name, ...profile } = body
  const [user] = await db
    .update(users)
    .set({
      profile: { ...(req.user.profile ?? {}), ...profile },
      ...(name ? { name } : {}),
    })
    .where(eq(users.id, req.user.id))
    .returning()
  res.json(publicUser(user))
})

// ------------------------------------------------------------ universities
const list = (type) => async (req, res) => {
  const all = req.query.includeUnpublished === 'true'
  const rows = await db
    .select()
    .from(universities)
    .where(all ? eq(universities.type, type) : and(eq(universities.type, type), eq(universities.published, true)))
  res.json(rows.map((r) => ({ ...r.data, published: r.published })))
}

const one = (type) => async (req, res) => {
  const [r] = await db
    .select()
    .from(universities)
    .where(and(eq(universities.id, req.params.id), eq(universities.type, type)))
  if (!r || !r.published) return fail(res, 404, 'notFound')
  res.json({ ...r.data, published: r.published })
}

router.get('/universities/public', list('public'))
router.get('/universities/private', list('private'))
router.get('/universities/public/:id', one('public'))
router.get('/universities/private/:id', one('private'))

router.post('/admin/universities', requireUser(true), async (req, res) => {
  const b = req.body ?? {}
  if (!b.nameEn || !['public', 'private'].includes(b.type)) return fail(res, 400, 'invalidInput')
  const record = {
    id: `${b.type}-new-${Date.now()}`,
    name: { en: b.nameEn, bn: b.nameBn || b.nameEn },
    shortName: { en: b.nameEn, bn: b.nameBn || b.nameEn },
    city: { en: b.city || 'Dhaka', bn: b.city || 'ঢাকা' },
    type: b.type,
    established: Number(b.established) || 2020,
    published: Boolean(b.published),
    website: b.website || '',
    sourceUrl: b.sourceUrl || '',
    lastVerified: new Date().toISOString().slice(0, 10),
    units: [],
    departments: [],
    applicationFee: Number(b.applicationFee) || 0,
    seatsTotal: 0,
    groups: b.groups || [],
    minSscGpa: Number(b.minSscGpa) || 0,
    minHscGpa: Number(b.minHscGpa) || 0,
    deadline: b.deadline || null,
    examDate: b.examDate || null,
    examPattern: b.examPattern || 'MCQ',
    admissionDeadline: b.deadline || null,
    admissionFee: Number(b.applicationFee) || 0,
  }
  await db.insert(universities).values({
    id: record.id,
    type: record.type,
    published: record.published,
    data: record,
  })
  res.json(record)
})

router.patch('/admin/universities/:id', requireUser(true), async (req, res) => {
  const [r] = await db.select().from(universities).where(eq(universities.id, req.params.id))
  if (!r) return fail(res, 404, 'notFound')
  const b = req.body ?? {}
  const rec = { ...r.data }
  if (b.nameEn) rec.name = { ...rec.name, en: b.nameEn }
  if (b.nameBn) rec.name = { ...rec.name, bn: b.nameBn }
  if (b.city) rec.city = { en: b.city, bn: b.city }
  if (b.website !== undefined) rec.website = b.website
  if (b.sourceUrl !== undefined) rec.sourceUrl = b.sourceUrl
  if (b.lastVerified !== undefined) rec.lastVerified = b.lastVerified
  if (b.established !== undefined) rec.established = Number(b.established)
  const published = b.published !== undefined ? Boolean(b.published) : r.published
  const type = b.type ?? r.type
  rec.published = published
  rec.type = type
  await db
    .update(universities)
    .set({ data: rec, published, type, updatedAt: new Date() })
    .where(eq(universities.id, r.id))
  res.json(rec)
})

router.delete('/admin/universities/:id', requireUser(true), async (req, res) => {
  const deleted = await db
    .delete(universities)
    .where(eq(universities.id, req.params.id))
    .returning({ id: universities.id })
  if (!deleted.length) return fail(res, 404, 'notFound')
  res.json({ deleted: true })
})

// --------------------------------------------------------------- admin: users
const userRow = (u) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  nameEn: u.nameEn,
  role: u.role,
  createdAt: u.createdAt,
  profile: u.profile ?? {},
})

router.get('/admin/users', requireUser(true), async (req, res) => {
  const q = String(req.query.q ?? '').trim()
  const rows = q
    ? await db
        .select()
        .from(users)
        .where(or(ilike(users.email, `%${q}%`), ilike(users.name, `%${q}%`)))
        .orderBy(desc(users.createdAt))
    : await db.select().from(users).orderBy(desc(users.createdAt))
  res.json(rows.map(userRow))
})

router.get('/admin/users/:id', requireUser(true), async (req, res) => {
  const [row] = await db.select().from(users).where(eq(users.id, req.params.id))
  if (!row) return fail(res, 404, 'notFound')
  const [attempts] = await db
    .select({ total: sql`count(*)::int` })
    .from(schema.attempts)
    .where(eq(schema.attempts.userId, row.id))
  res.json({ ...userRow(row), attempts: Number(attempts?.total ?? 0) })
})

router.delete('/admin/users/:id', requireUser(true), async (req, res) => {
  if (req.params.id === req.user.id) return fail(res, 400, 'cannotDeleteSelf')
  const [row] = await db.select().from(users).where(eq(users.id, req.params.id))
  if (!row) return fail(res, 404, 'notFound')
  if (row.role === 'admin') {
    const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, 'admin'))
    if (admins.length <= 1) return fail(res, 400, 'lastAdmin')
  }
  await db.delete(users).where(eq(users.id, row.id)) // sessions/attempts/messages cascade
  res.json({ deleted: true })
})

// ------------------------------------------------------------------- videos
/** Accepts watch?v=, youtu.be/, /embed/, /shorts/ and /live/ URLs. */
const YOUTUBE_ID = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/
const parseYoutubeId = (url) => String(url ?? '').match(YOUTUBE_ID)?.[1] ?? null

router.get('/videos', async (req, res) => {
  const subject = String(req.query.subject ?? '').trim()
  const query = db.select().from(videos)
  const rows = subject
    ? await query.where(eq(videos.subject, subject)).orderBy(desc(videos.createdAt))
    : await query.orderBy(desc(videos.createdAt))
  res.json(rows)
})

router.post('/admin/videos', requireUser(true), async (req, res) => {
  const b = req.body ?? {}
  const title = String(b.title ?? '').trim().slice(0, 200)
  const subject = String(b.subject ?? '').trim().toLowerCase().slice(0, 40)
  const youtubeId = parseYoutubeId(b.youtubeUrl)
  if (!title || !subject) return fail(res, 400, 'titleAndSubjectRequired')
  if (!youtubeId) return fail(res, 400, 'invalidYoutubeUrl')
  const [row] = await db
    .insert(videos)
    .values({
      id: `v-${randomUUID()}`,
      title,
      subject,
      topic: String(b.topic ?? '').trim().slice(0, 120),
      youtubeUrl: String(b.youtubeUrl).trim(),
      youtubeId,
      channel: b.channel ? String(b.channel).trim().slice(0, 120) : null,
      addedBy: req.user.id,
    })
    .returning()
  res.json(row)
})

router.delete('/admin/videos/:id', requireUser(true), async (req, res) => {
  const deleted = await db
    .delete(videos)
    .where(eq(videos.id, req.params.id))
    .returning({ id: videos.id })
  if (!deleted.length) return fail(res, 404, 'notFound')
  res.json({ deleted: true })
})

// -------------------------------------------------------------- professors
router.get('/professors', async (req, res) => {
  const q = String(req.query.q ?? '').trim()
  const rows = q
    ? await db
        .select()
        .from(professors)
        .where(or(ilike(professors.name, `%${q}%`), ilike(professors.university, `%${q}%`)))
        .orderBy(professors.university, professors.name)
    : await db.select().from(professors).orderBy(professors.university, professors.name)
  res.json(rows.map(professorRow))
})

const professorRow = (p) => ({
  id: p.id,
  university: p.university,
  city: p.city,
  country: p.country,
  universityRank: p.universityRank,
  universityWebsite: p.universityWebsite,
  facultyDirectory: p.facultyDirectory,
  name: p.name,
  title: p.title,
  email: p.email,
  emailStatus: p.emailStatus,
  department: p.department,
  researchFields: p.researchFields ?? [],
  profileUrl: p.profileUrl,
  createdAt: p.createdAt,
})

router.post('/admin/professors', requireUser(true), async (req, res) => {
  const b = req.body ?? {}
  const name = String(b.name ?? '').trim().slice(0, 160)
  const university = String(b.university ?? '').trim().slice(0, 160)
  if (!name || !university) return fail(res, 400, 'nameAndUniversityRequired')

  const fields = Array.isArray(b.researchFields)
    ? b.researchFields.map((f) => String(f).trim()).filter(Boolean).slice(0, 12)
    : String(b.researchFields ?? '')
        .split(',')
        .map((f) => f.trim())
        .filter(Boolean)
        .slice(0, 12)

  const [row] = await db
    .insert(professors)
    .values({
      id: `p-${randomUUID()}`,
      university,
      country: b.country ? String(b.country).trim().slice(0, 80) : null,
      city: b.city ? String(b.city).trim().slice(0, 80) : null,
      universityRank: Number.isFinite(Number(b.universityRank))
        ? Number(b.universityRank)
        : null,
      universityWebsite: b.universityWebsite ? String(b.universityWebsite).trim() : null,
      facultyDirectory: b.facultyDirectory ? String(b.facultyDirectory).trim() : null,
      name,
      title: b.title ? String(b.title).trim().slice(0, 200) : null,
      email: b.email ? normalizeEmail(b.email) : null,
      emailStatus: b.emailStatus ? String(b.emailStatus).trim().slice(0, 200) : null,
      department: b.department ? String(b.department).trim().slice(0, 200) : null,
      researchFields: fields,
      profileUrl: b.profileUrl ? String(b.profileUrl).trim() : null,
      addedBy: req.user.id,
    })
    .returning()
  res.json(professorRow(row))
})

router.delete('/admin/professors/:id', requireUser(true), async (req, res) => {
  const deleted = await db
    .delete(professors)
    .where(eq(professors.id, req.params.id))
    .returning({ id: professors.id })
  if (!deleted.length) return fail(res, 404, 'notFound')
  res.json({ deleted: true })
})

// ---------------------------------------------------------------- rankings
//
// Bangladesh university rankings. Students read; admins maintain. `category`
// separates the public and private lists because each is ranked on its own, and
// `nationalRank` is the position inside that list (never invented by the app).

const rankingRow = (r) => ({
  id: r.id,
  university: r.university,
  shortName: r.shortName,
  category: r.category,
  city: r.city,
  nationalRank: r.nationalRank,
  worldRank: r.worldRank,
  score: r.score,
  year: r.year,
  source: r.source,
  sourceUrl: r.sourceUrl,
  notes: r.notes,
  updatedAt: r.updatedAt,
})

/** Shared input parsing so create and update validate the same way. */
const rankingValues = (b) => {
  const rank = Number(b.nationalRank)
  const world = b.worldRank === '' || b.worldRank == null ? null : Number(b.worldRank)
  const score = b.score === '' || b.score == null ? null : Number(b.score)
  const year = b.year === '' || b.year == null ? null : Number(b.year)
  const category = b.category === 'private' ? 'private' : 'public'
  return {
    university: String(b.university ?? '').trim().slice(0, 160),
    shortName: b.shortName ? String(b.shortName).trim().slice(0, 20) : null,
    category,
    city: b.city ? String(b.city).trim().slice(0, 80) : null,
    nationalRank: Number.isFinite(rank) ? Math.trunc(rank) : null,
    worldRank: Number.isFinite(world) ? Math.trunc(world) : null,
    score: Number.isFinite(score) ? Math.trunc(score) : null,
    year: Number.isFinite(year) ? Math.trunc(year) : null,
    source: b.source ? String(b.source).trim().slice(0, 200) : null,
    sourceUrl: b.sourceUrl ? String(b.sourceUrl).trim().slice(0, 300) : null,
    notes: b.notes ? String(b.notes).trim().slice(0, 500) : null,
  }
}

router.get('/rankings', async (req, res) => {
  const category = String(req.query.category ?? '').trim()
  const order = [rankings.nationalRank, rankings.university]
  const rows =
    category && category !== 'all'
      ? await db.select().from(rankings).where(eq(rankings.category, category)).orderBy(...order)
      : await db.select().from(rankings).orderBy(...order)
  res.json(rows.map(rankingRow))
})

router.post('/admin/rankings', requireUser(true), async (req, res) => {
  const v = rankingValues(req.body ?? {})
  if (!v.university) return fail(res, 400, 'universityRequired')
  if (!v.nationalRank || v.nationalRank < 1) return fail(res, 400, 'rankRequired')

  const [row] = await db
    .insert(rankings)
    .values({ id: `r-${randomUUID()}`, ...v, addedBy: req.user.id })
    .returning()
  res.json(rankingRow(row))
})

router.patch('/admin/rankings/:id', requireUser(true), async (req, res) => {
  const v = rankingValues(req.body ?? {})
  if (!v.university) return fail(res, 400, 'universityRequired')
  if (!v.nationalRank || v.nationalRank < 1) return fail(res, 400, 'rankRequired')

  const [row] = await db
    .update(rankings)
    .set({ ...v, updatedAt: new Date() })
    .where(eq(rankings.id, req.params.id))
    .returning()
  if (!row) return fail(res, 404, 'notFound')
  res.json(rankingRow(row))
})

router.delete('/admin/rankings/:id', requireUser(true), async (req, res) => {
  const deleted = await db
    .delete(rankings)
    .where(eq(rankings.id, req.params.id))
    .returning({ id: rankings.id })
  if (!deleted.length) return fail(res, 404, 'notFound')
  res.json({ deleted: true })
})

// --------------------------------------------------------------------- mail
router.post('/mail', requireUser(false), async (req, res) => {
  const b = req.body ?? {}
  const toEmail = normalizeEmail(b.toEmail)
  let to = null
  if (b.toUserId) [to] = await db.select().from(users).where(eq(users.id, String(b.toUserId)))
  else if (toEmail) [to] = await db.select().from(users).where(eq(users.email, toEmail))
  if (!to) return fail(res, 404, 'recipientNotFound')
  if (to.id === req.user.id) return fail(res, 400, 'cannotMailSelf')
  const subject = String(b.subject ?? '').trim().slice(0, 200)
  const body = String(b.body ?? '').trim().slice(0, 5000)
  if (!subject || !body) return fail(res, 400, 'subjectAndBodyRequired')
  const [row] = await db
    .insert(messages)
    .values({
      id: `m-${randomUUID()}`,
      fromUserId: req.user.id,
      toUserId: to.id,
      subject,
      body,
    })
    .returning()
  res.json({ ...row, peer: { id: to.id, name: to.name, email: to.email } })
})

const mailbox = (direction) => async (req, res) => {
  const mine = direction === 'inbox' ? messages.toUserId : messages.fromUserId
  const peerColumn = direction === 'inbox' ? messages.fromUserId : messages.toUserId
  const rows = await db
    .select({
      id: messages.id,
      subject: messages.subject,
      body: messages.body,
      readAt: messages.readAt,
      createdAt: messages.createdAt,
      peerId: users.id,
      peerName: users.name,
      peerEmail: users.email,
    })
    .from(messages)
    .innerJoin(users, eq(users.id, peerColumn))
    .where(eq(mine, req.user.id))
    .orderBy(desc(messages.createdAt))
  res.json(
    rows.map((r) => ({
      id: r.id,
      subject: r.subject,
      body: r.body,
      readAt: r.readAt,
      createdAt: r.createdAt,
      peer: { id: r.peerId, name: r.peerName, email: r.peerEmail },
    }))
  )
}

router.get('/mail/inbox', requireUser(false), mailbox('inbox'))
router.get('/mail/sent', requireUser(false), mailbox('sent'))

/**
 * Who the caller may write to: admins write to anyone, students only to admins.
 * (Students cannot read /admin/users, so they need this list.)
 */
router.get('/mail/contacts', requireUser(false), async (req, res) => {
  const rows =
    req.user.role === 'admin'
      ? await db
          .select({ id: users.id, name: users.name, email: users.email, role: users.role })
          .from(users)
          .orderBy(users.name)
      : await db
          .select({ id: users.id, name: users.name, email: users.email, role: users.role })
          .from(users)
          .where(eq(users.role, 'admin'))
          .orderBy(users.name)
  res.json(rows.filter((u) => u.id !== req.user.id))
})

router.get('/mail/unread', requireUser(false), async (req, res) => {
  const [row] = await db
    .select({ total: sql`count(*)::int` })
    .from(messages)
    .where(and(eq(messages.toUserId, req.user.id), isNull(messages.readAt)))
  res.json({ total: Number(row?.total ?? 0) })
})

router.post('/mail/:id/read', requireUser(false), async (req, res) => {
  const updated = await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(and(eq(messages.id, req.params.id), eq(messages.toUserId, req.user.id)))
    .returning({ id: messages.id })
  if (!updated.length) return fail(res, 404, 'notFound')
  res.json({ read: true })
})

// ---------------------------------------------------------------- newspaper
// Public RSS aggregation (national + international), cached 10 minutes server-side.
router.get('/news', async (req, res) => {
  const scope = ['national', 'international'].includes(String(req.query.scope))
    ? String(req.query.scope)
    : 'all'
  const limit = Number(req.query.limit) || 24
  try {
    res.json(await getNews({ scope, limit }))
  } catch {
    res.status(502).json({ message: 'newsUnavailable' })
  }
})

// The two featured papers with a thumbnail (og:image of their latest story).
router.get('/news/papers', async (_req, res) => {
  try {
    res.json(await getPapers())
  } catch {
    res.status(502).json({ message: 'newsUnavailable' })
  }
})

export default router
