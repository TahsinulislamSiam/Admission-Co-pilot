/**
 * Seed `rankings` from Backend/server/db/seed/rankings.json. Idempotent: rows are
 * matched on (university, category, year) and skipped when already present.
 *
 *   node Backend/scripts/seed-rankings.mjs
 */
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { and, eq } from 'drizzle-orm'
import { db, hasDatabase } from '../server/db/index.js'
import { rankings } from '../server/db/schema.js'

if (!hasDatabase) {
  console.error('DATABASE_URL missing')
  process.exit(1)
}

const seed = JSON.parse(
  readFileSync(new URL('../server/db/seed/rankings.json', import.meta.url), 'utf8')
)

let inserted = 0
let skipped = 0

for (const r of seed.rankings) {
  const [existing] = await db
    .select({ id: rankings.id })
    .from(rankings)
    .where(
      and(
        eq(rankings.university, r.university),
        eq(rankings.category, r.category),
        eq(rankings.year, r.year)
      )
    )

  if (existing) {
    skipped += 1
    continue
  }

  await db.insert(rankings).values({
    id: `r-${randomUUID()}`,
    university: r.university,
    shortName: r.shortName ?? null,
    category: r.category,
    city: r.city ?? null,
    nationalRank: r.nationalRank,
    worldRank: r.worldRank ?? null,
    score: r.score ?? null,
    year: r.year ?? null,
    source: r.source ?? null,
    sourceUrl: r.sourceUrl ?? null,
    notes: r.notes ?? null,
  })
  inserted += 1
}

console.log(`seeded: ${inserted} inserted, ${skipped} already present`)
