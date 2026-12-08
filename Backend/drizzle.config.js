import 'dotenv/config'
import { defineConfig } from 'drizzle-kit'

// Paths are relative to Backend/, where the db:* npm scripts run.
export default defineConfig({
  dialect: 'postgresql',
  schema: './server/db/schema.js',
  out: './server/db/migrations',
  dbCredentials: { url: process.env.DATABASE_URL },
})
