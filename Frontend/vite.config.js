import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  const assistantPort = env.ASSISTANT_PORT || '8787';
  const liveAssistant = env.VITE_ASSISTANT_MODE === 'live';
  const useDb = env.VITE_USE_DB === 'true';
  const dbProxy = useDb
    ? Object.fromEntries(
        [
          '/api/auth',
          '/api/users',
          '/api/universities',
          '/api/admin/users',
          '/api/admin/universities',
          '/api/admin/videos',
          '/api/videos',
          '/api/mail',
          '/api/professors',
          '/api/admin/professors',
          '/api/rankings',
          '/api/admin/rankings',
          '/api/written',
          '/api/news',
        ].map((p) => [
          p,
          { target: `http://localhost:${assistantPort}`, changeOrigin: true },
        ])
      )
    : {};

  return {
    plugins: [react()],

    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@shared': path.resolve(__dirname, '../Shared/fixtures'),
      },
    },

    server: {
      fs: { allow: [__dirname, path.resolve(__dirname, '../Shared')] },
      port: 5173,

      // Assistant API proxy
      proxy: {
        ...dbProxy,
        // Live fee check (Backend/server/routes/fees.js). Public and database-free,
        // so it is proxied whenever a backend is running in development.
        '/api/universities/private/fees': { target: `http://localhost:${assistantPort}`, changeOrigin: true },
        // QS World University Rankings feed (Backend/server/routes/qsRankings.js)
        '/api/rankings/qs': { target: `http://localhost:${assistantPort}`, changeOrigin: true },
        // Question-bank mock tests (Backend/server/routes/mocktest.js)
        '/api/mocktest': { target: `http://localhost:${assistantPort}`, changeOrigin: true },
        // RAG question search: server-side proxy in Backend/server/rag.js
        '/api/rag': { target: `http://localhost:${assistantPort}`, changeOrigin: true },
        ...(liveAssistant
          ? {
              // live mode: API proxy (Backend/server/index.js, run `npm run dev` in Backend/)
              '/api/assistant': {
                target: `http://localhost:${assistantPort}`,
                changeOrigin: true,
              },
              // Postgres health (Backend/server/db.js) lives on the same API server.
              '/api/db': `http://localhost:${assistantPort}`,
              '/api/health': `http://localhost:${assistantPort}`,
            }
          : {
              // default: Gemini server (Backend/server/gemini.js, `npm run dev:gemini`)
              '/api/assistant/chat': 'http://localhost:3001',
              // Postgres health (Backend/server/db.js) lives on the same API server.
              '/api/db': `http://localhost:${assistantPort}`,
              '/api/health': `http://localhost:${assistantPort}`,
            }),
      },
    },

    test: {
      environment: 'jsdom',
      setupFiles: ['./vitest.setup.js'],
      globals: true,
      css: true,
      // heavy pages (charts, MSW round-trips) exceed 5s when all files run in parallel
      testTimeout: 20000,
      hookTimeout: 20000,
    },
  }
})
