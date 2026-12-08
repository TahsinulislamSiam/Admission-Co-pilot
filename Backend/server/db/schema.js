/**
 * Postgres schema (Neon). Identity, ownership and status live in real columns
 * so they can be indexed and joined; the rich bilingual content that the UI
 * already consumes stays in `data` (jsonb), so the API returns the same shapes
 * the MSW mocks did.
 */
import { pgTable, text, boolean, timestamp, integer, real, jsonb, index } from 'drizzle-orm/pg-core'

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(), // stored lower-cased
  name: text('name').notNull(),
  nameEn: text('name_en'),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('student'), // 'student' | 'admin'
  profile: jsonb('profile'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const sessions = pgTable(
  'sessions',
  {
    token: text('token').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)]
)

export const universities = pgTable(
  'universities',
  {
    id: text('id').primaryKey(),
    type: text('type').notNull(), // 'public' | 'private'
    published: boolean('published').notNull().default(true),
    data: jsonb('data').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('universities_type_idx').on(t.type)]
)

export const questions = pgTable(
  'questions',
  {
    id: text('id').primaryKey(),
    subject: text('subject').notNull(),
    status: text('status').notNull().default('approved'),
    data: jsonb('data').notNull(),
  },
  (t) => [index('questions_status_idx').on(t.status)]
)

export const tests = pgTable('tests', {
  id: text('id').primaryKey(),
  data: jsonb('data').notNull(), // title, subject, durationSec, questionIds, ...
})

export const attempts = pgTable(
  'attempts',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    testId: text('test_id')
      .notNull()
      .references(() => tests.id, { onDelete: 'cascade' }),
    data: jsonb('data').notNull(), // answers, labels, stats
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
  },
  (t) => [index('attempts_user_idx').on(t.userId)]
)

export const circulars = pgTable(
  'circulars',
  {
    id: text('id').primaryKey(),
    universityId: text('university_id').references(() => universities.id, {
      onDelete: 'set null',
    }),
    status: text('status').notNull().default('pending_review'),
    data: jsonb('data').notNull(),
    uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('circulars_status_idx').on(t.status)]
)

/**
 * Video lessons, added by an admin and grouped by subject (math, physics,
 * chemistry, ...) then topic ("Integration"). Only the YouTube URL is stored on
 * top of the plain columns; the rest of the record is editable metadata.
 */
export const videos = pgTable(
  'videos',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    subject: text('subject').notNull(), // 'math' | 'physics' | 'chemistry' | ...
    topic: text('topic').notNull().default(''),
    youtubeUrl: text('youtube_url').notNull(),
    youtubeId: text('youtube_id').notNull(), // 11-char id, used for the embed
    channel: text('channel'),
    addedBy: text('added_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('videos_subject_idx').on(t.subject)]
)

/**
 * In-app mailbox (admin <-> user). Not email: both parties read it inside the
 * app, so it works without SMTP credentials and is fully backed by the database.
 */
export const messages = pgTable(
  'messages',
  {
    id: text('id').primaryKey(),
    fromUserId: text('from_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    toUserId: text('to_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    subject: text('subject').notNull(),
    body: text('body').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('messages_to_idx').on(t.toUserId),
    index('messages_from_idx').on(t.fromUserId),
  ]
)

/**
 * University faculty contacts (from Backend/data/professor.json). Denormalised on purpose —
 * one row per professor repeating the university fields — because the student
 * view only groups by university and the admin form edits a whole row at once.
 */
export const professors = pgTable(
  'professors',
  {
    id: text('id').primaryKey(),
    university: text('university').notNull(),
    country: text('country'),
    city: text('city'),
    universityRank: integer('university_rank'),
    universityWebsite: text('university_website'),
    facultyDirectory: text('faculty_directory'),
    name: text('name').notNull(),
    title: text('title'),
    email: text('email'),
    emailStatus: text('email_status'),
    department: text('department'),
    researchFields: jsonb('research_fields').$type().default([]),
    profileUrl: text('profile_url'),
    addedBy: text('added_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('professors_university_idx').on(t.university),
    index('professors_name_idx').on(t.name),
  ]
)

/**
 * Bangladesh university rankings. One row per university, maintained by an
 * admin because the app never invents a position: `nationalRank` is the
 * position inside its own `category` list ('public' | 'private'), and
 * `worldRank` is kept only when a published source states one.
 */
export const rankings = pgTable(
  'rankings',
  {
    id: text('id').primaryKey(),
    university: text('university').notNull(),
    shortName: text('short_name'),
    category: text('category').notNull().default('public'), // 'public' | 'private'
    city: text('city'),
    nationalRank: integer('national_rank').notNull(),
    worldRank: integer('world_rank'),
    score: integer('score'), // optional 0-100 composite score
    year: integer('year'),
    source: text('source'),
    sourceUrl: text('source_url'),
    notes: text('notes'),
    addedBy: text('added_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('rankings_rank_idx').on(t.nationalRank),
    index('rankings_university_idx').on(t.university),
    index('rankings_category_idx').on(t.category),
  ]
)

/**
 * Finished question-bank practice/exam attempts. Only identifiers and results
 * are stored: question text and solutions stay in the external question bank
 * and are re-fetched by `document_id` when a past attempt is reviewed.
 * `items` is [{ document_id, selected, status, chapter }].
 */
export const mockAttempts = pgTable(
  'mock_attempts',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    subject: text('subject').notNull(),
    paper: text('paper'),
    chapters: jsonb('chapters').notNull(), // [] = all chapters
    mode: text('mode').notNull(), // 'practice' | 'exam'
    questionCount: integer('question_count').notNull(),
    negativeMark: real('negative_mark').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }).notNull().defaultNow(),
    durationSec: integer('duration_sec').notNull().default(0),
    total: integer('total').notNull(),
    correct: integer('correct').notNull(),
    wrong: integer('wrong').notNull(),
    skipped: integer('skipped').notNull(),
    score: real('score').notNull(),
    maxScore: real('max_score').notNull(),
    percentage: real('percentage').notNull(),
    items: jsonb('items').notNull(),
  },
  (t) => [index('mock_attempts_user_idx').on(t.userId, t.finishedAt)]
)

/**
 * Written exam section.
 *
 * A paper holds written questions; a student writes the answers by hand, scans
 * them to one PDF and uploads it against the paper. `writtenFiles` keeps the PDF
 * bytes in their own table (base64 in a text column, drizzle-portable on Neon) so
 * listing submissions never pulls megabytes, while `writtenSubmissions` keeps the
 * status, marks and feedback an admin reviews.
 */
export const writtenPapers = pgTable(
  'written_papers',
  {
    id: text('id').primaryKey(),
    title: text('title').notNull(),
    subject: text('subject').notNull(),
    paper: text('paper'), // e.g. "1st Paper"
    instructions: text('instructions'),
    durationMin: integer('duration_min'),
    published: boolean('published').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('written_papers_subject_idx').on(t.subject)]
)

export const writtenQuestions = pgTable(
  'written_questions',
  {
    id: text('id').primaryKey(),
    paperId: text('paper_id')
      .notNull()
      .references(() => writtenPapers.id, { onDelete: 'cascade' }),
    position: integer('position').notNull().default(1),
    prompt: text('prompt').notNull(),
    marks: integer('marks').notNull().default(10),
    guidance: text('guidance'),
  },
  (t) => [index('written_questions_paper_idx').on(t.paperId, t.position)]
)

export const writtenSubmissions = pgTable(
  'written_submissions',
  {
    id: text('id').primaryKey(),
    paperId: text('paper_id')
      .notNull()
      .references(() => writtenPapers.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('uploaded'), // 'uploaded' | 'reviewed'
    fileName: text('file_name'),
    fileSize: integer('file_size').notNull().default(0),
    note: text('note'),
    marksAwarded: integer('marks_awarded'),
    maxMarks: integer('max_marks'),
    feedback: text('feedback'),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    reviewedBy: text('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('written_submissions_user_idx').on(t.userId, t.createdAt),
    index('written_submissions_paper_idx').on(t.paperId),
  ]
)

/** The uploaded answer sheet itself: one PDF per submission. */
export const writtenFiles = pgTable('written_files', {
  submissionId: text('submission_id')
    .primaryKey()
    .references(() => writtenSubmissions.id, { onDelete: 'cascade' }),
  mimeType: text('mime_type').notNull().default('application/pdf'),
  sizeBytes: integer('size_bytes').notNull().default(0),
  data: text('data').notNull(), // base64 of the uploaded PDF
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})
