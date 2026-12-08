import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MAX_PDF_BYTES, looksLikePdf } from './written.js'
import { writtenPapersSeed } from '../../../Shared/fixtures/seed/writtenExams.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const migration = readFileSync(
  join(HERE, '..', 'db', 'migrations', '0005_written_exams.sql'),
  'utf8'
)

describe('answer sheet validation', () => {
  it('accepts a file that starts with the PDF signature', () => {
    expect(looksLikePdf(Buffer.from('%PDF-1.7\n%âãÏÓ\n1 0 obj'))).toBe(true)
  })

  it('accepts a PDF that follows a small amount of scanner junk', () => {
    const junk = Buffer.concat([Buffer.alloc(200, 0x20), Buffer.from('%PDF-1.4\n')])
    expect(looksLikePdf(junk)).toBe(true)
  })

  it('rejects empty bodies, images and text files', () => {
    expect(looksLikePdf(null)).toBe(false)
    expect(looksLikePdf(Buffer.alloc(0))).toBe(false)
    expect(looksLikePdf(Buffer.from('hello there, this is not a pdf'))).toBe(false)
    expect(looksLikePdf(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(64)]))).toBe(false)
  })

  it('keeps a generous but finite upload ceiling', () => {
    expect(MAX_PDF_BYTES).toBe(8 * 1024 * 1024)
  })
})

describe('written exam seed', () => {
  it('ships papers whose questions all carry a prompt and marks', () => {
    expect(writtenPapersSeed.length).toBeGreaterThanOrEqual(2)
    for (const paper of writtenPapersSeed) {
      expect(paper.id).toMatch(/^wp-/)
      expect(paper.title.length).toBeGreaterThan(5)
      expect(paper.questions.length).toBeGreaterThan(0)
      for (const q of paper.questions) {
        expect(q.id).toMatch(/^wq-/)
        expect(q.prompt.length).toBeGreaterThan(20)
        expect(q.marks).toBeGreaterThan(0)
      }
      // positions are 1..n so the paper reads in order
      expect(paper.questions.map((q) => q.position)).toEqual(
        paper.questions.map((_q, i) => i + 1)
      )
    }
  })

  it('is not marked as an official board paper', () => {
    for (const paper of writtenPapersSeed) {
      expect(paper.title.toLowerCase()).toContain('practice')
      expect(paper.instructions).toMatch(/scan/i)
    }
  })
})

describe('migration', () => {
  it('creates the four written tables and the links a review needs', () => {
    for (const table of ['written_papers', 'written_questions', 'written_submissions', 'written_files']) {
      expect(migration).toContain(`CREATE TABLE "${table}"`)
    }
    // the stored sheet belongs to a submission, and is deleted with it
    expect(migration).toMatch(
      /ALTER TABLE "written_files" ADD CONSTRAINT [\s\S]*REFERENCES "public"\."written_submissions"\("id"\) ON DELETE cascade/
    )
    // submissions belong to a user and a paper
    expect(migration).toMatch(/written_submissions_user_id_users_id_fk/)
    expect(migration).toMatch(/written_submissions_paper_id_written_papers_id_fk/)
  })
})
