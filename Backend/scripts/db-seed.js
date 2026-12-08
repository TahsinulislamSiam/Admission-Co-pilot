/**
 * Load the mock seed data into Neon. Idempotent (upserts), safe to re-run.
 *   npm run db:seed
 * Run via vite-node because the seed modules use extensionless imports.
 */
import bcrypt from 'bcryptjs'
import { eq, sql } from 'drizzle-orm'
import { db, schema } from '../server/db/index.js'
import { seedUsers } from '../../Shared/fixtures/seed/users.js'
import { publicUniversities } from '../../Shared/fixtures/seed/publicUniversityData.js'
import { privateUniversities } from '../../Shared/fixtures/seed/privateUniversities.js'
import { questionReviews } from '../../Shared/fixtures/seed/questions.js'
import { tests, attempts } from '../../Shared/fixtures/seed/tests.js'
import { circulars } from '../../Shared/fixtures/seed/circulars.js'
import { seedVideos } from '../../Shared/fixtures/seed/videos.js'
import { writtenPapersSeed } from '../../Shared/fixtures/seed/writtenExams.js'

if (!db) {
  console.error('DATABASE_URL is not set in .env')
  process.exit(1)
}

const excluded = (col) => sql.raw(`excluded."${col}"`)

const upsert = async (table, rows, set) => {
  if (rows.length) await db.insert(table).values(rows).onConflictDoUpdate({ target: table.id, set })
}

// users (passwords hashed; the plaintext seed passwords are demo-only)
await db
  .insert(schema.users)
  .values(
    seedUsers.map((u) => ({
      id: u.id,
      email: u.email.toLowerCase(),
      name: u.name,
      nameEn: u.nameEn,
      passwordHash: bcrypt.hashSync(u.password, 10),
      role: u.role,
      profile: u.profile,
      createdAt: new Date(u.createdAt),
    }))
  )
  .onConflictDoNothing()

/**
 * Admin sign-in from the environment.
 *
 * Seeded users use demo addresses, so the account an operator actually logs in
 * with is set separately: ADMIN_EMAIL / ADMIN_PASSWORD in Backend/.env. The
 * password is hashed here, an existing account with that email is promoted, and
 * otherwise the seeded admin is renamed so its data and references (circulars,
 * reviews) stay attached instead of creating a second admin.
 */
const ensureAdmin = async () => {
  const email = String(process.env.ADMIN_EMAIL ?? '').trim().toLowerCase()
  const password = String(process.env.ADMIN_PASSWORD ?? '')
  if (!email || !password) return null

  const passwordHash = bcrypt.hashSync(password, 10)
  const [existing] = await db.select().from(schema.users).where(eq(schema.users.email, email))

  if (existing) {
    await db.update(schema.users).set({ role: 'admin', passwordHash }).where(eq(schema.users.id, existing.id))
    return { action: 'updated', email, id: existing.id }
  }

  const [seededAdmin] = await db.select().from(schema.users).where(eq(schema.users.role, 'admin'))
  if (seededAdmin) {
    await db.update(schema.users).set({ email, passwordHash }).where(eq(schema.users.id, seededAdmin.id))
    return { action: 'renamed', email, id: seededAdmin.id }
  }

  await db.insert(schema.users).values({
    id: 'u-admin',
    email,
    name: 'Admin',
    nameEn: 'Admin User',
    passwordHash,
    role: 'admin',
    profile: null,
  })
  return { action: 'created', email, id: 'u-admin' }
}

const admin = await ensureAdmin()

const uniRows = [
  ...publicUniversities.map((u) => ({ ...u, type: 'public' })),
  ...privateUniversities.map((u) => ({ ...u, type: 'private' })),
].map((u) => ({ id: u.id, type: u.type, published: u.published !== false, data: u }))
await upsert(schema.universities, uniRows, {
  type: excluded('type'),
  published: excluded('published'),
  data: excluded('data'),
})

await upsert(
  schema.questions,
  questionReviews.map((q) => ({ id: q.id, subject: q.subject, status: q.status ?? 'approved', data: q })),
  { subject: excluded('subject'), status: excluded('status'), data: excluded('data') }
)

// tests keep only question ids; the full questions live in the questions table
await upsert(
  schema.tests,
  tests.map(({ questions: _q, ...t }) => ({ id: t.id, data: t })),
  { data: excluded('data') }
)

await db
  .insert(schema.attempts)
  .values(
    attempts.map((a) => ({
      id: a.id,
      userId: a.userId,
      testId: a.testId,
      data: a,
      submittedAt: a.submittedAt ? new Date(a.submittedAt) : null,
    }))
  )
  .onConflictDoNothing()

await upsert(
  schema.circulars,
  circulars.map((c) => ({
    id: c.id,
    universityId: uniRows.some((u) => u.id === c.universityId) ? c.universityId : null,
    status: c.status,
    data: c,
    uploadedAt: new Date(c.uploadedAt),
  })),
  { status: excluded('status'), data: excluded('data') }
)

// Starter YouTube lessons. Upserted on the id, so re-running never duplicates
// them and an admin who deletes one gets it back only if it is still listed in
// the seed file.
await upsert(
  schema.videos,
  seedVideos.map((v) => ({
    id: v.id,
    title: v.title,
    subject: v.subject,
    topic: v.topic ?? '',
    youtubeUrl: v.youtubeUrl,
    youtubeId: v.youtubeId,
    channel: v.channel ?? null,
    createdAt: new Date(v.createdAt),
  })),
  {
    title: excluded('title'),
    subject: excluded('subject'),
    topic: excluded('topic'),
    youtubeUrl: excluded('youtube_url'),
    youtubeId: excluded('youtube_id'),
    channel: excluded('channel'),
  }
)

// Written exam papers and their questions (the section a student uploads a PDF to).
await upsert(
  schema.writtenPapers,
  writtenPapersSeed.map((p) => ({
    id: p.id,
    title: p.title,
    subject: p.subject,
    paper: p.paper ?? null,
    instructions: p.instructions ?? null,
    durationMin: p.durationMin ?? null,
    published: p.published !== false,
    createdAt: new Date(p.createdAt),
  })),
  {
    title: excluded('title'),
    subject: excluded('subject'),
    paper: excluded('paper'),
    instructions: excluded('instructions'),
    durationMin: excluded('duration_min'),
    published: excluded('published'),
  }
)

await upsert(
  schema.writtenQuestions,
  writtenPapersSeed.flatMap((p) =>
    (p.questions ?? []).map((q) => ({
      id: q.id,
      paperId: p.id,
      position: q.position,
      prompt: q.prompt,
      marks: q.marks ?? 10,
      guidance: q.guidance ?? null,
    }))
  ),
  {
    position: excluded('position'),
    prompt: excluded('prompt'),
    marks: excluded('marks'),
    guidance: excluded('guidance'),
  }
)

console.log(
  `Seeded: ${seedUsers.length} users, ${uniRows.length} universities, ${questionReviews.length} questions, ` +
    `${tests.length} tests, ${attempts.length} attempts, ${circulars.length} circulars, ` +
    `${seedVideos.length} videos, ${writtenPapersSeed.length} written papers` +
    (admin ? `, admin ${admin.action} (${admin.email})` : '')
)
process.exit(0)
