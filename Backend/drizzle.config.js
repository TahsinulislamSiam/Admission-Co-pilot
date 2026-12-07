import './config/loadEnv.js'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'drizzle-kit'

const backendDir = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  dialect: 'postgresql',
  schema: path.join(backendDir, 'server/db/schema.js'),
  out: path.join(backendDir, 'server/db/migrations'),
  dbCredentials: { url: process.env.DATABASE_URL },
})
