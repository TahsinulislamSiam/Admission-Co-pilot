/**
 * Apply ONE migration file from server/db/migrations without drizzle's journal check.
 *
 *   node scripts/apply-migration.mjs 0004_mock_attempts
 *
 * Why: `drizzle-kit migrate` replays every migration newer than the last one it
 * recorded. Migrations 0002/0003 were applied outside it, so it stops on
 * "relation already exists" before reaching newer files. This runs just the file
 * you name, inside a transaction, and prints the result.
 */
import '../config/loadEnv.js'
import { readFileSync } from 'node:fs'
import { Pool } from '@neondatabase/serverless'
import ws from 'ws'
import { neonConfig } from '@neondatabase/serverless'

neonConfig.webSocketConstructor = ws

const name = process.argv[2]
if (!name) {
  console.error('Usage: node scripts/apply-migration.mjs <migration-name, e.g. 0004_mock_attempts>')
  process.exit(1)
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set')
  process.exit(1)
}

const sql = readFileSync(new URL(`../server/db/migrations/${name}.sql`, import.meta.url), 'utf8')
const statements = sql.split('--> statement-breakpoint').map((s) => s.trim()).filter(Boolean)

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const client = await pool.connect()
try {
  await client.query('BEGIN')
  for (const s of statements) await client.query(s)
  await client.query('COMMIT')
  console.log(`Applied ${name} (${statements.length} statements).`)
} catch (e) {
  await client.query('ROLLBACK').catch(() => {})
  console.error(`Failed, nothing changed: ${e.message}`)
  process.exitCode = 1
} finally {
  client.release()
  await pool.end()
}
