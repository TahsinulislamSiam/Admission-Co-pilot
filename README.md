# ADMISSION-CO-PILOT

The application is split into independently installable Frontend and Backend packages. Shared seed fixtures live in Shared/fixtures.

## Frontend

Run `npm install`, `npm run dev`, `npm run build`, `npm test`, or `npm run lint` from Frontend/.

## Backend

Run `npm install`, `npm run dev`, `npm test`, or `npm run lint` from Backend/. Copy `.env.example` to `.env` and configure server credentials locally. Database commands include `npm run db:check`, `npm run db:generate`, and `npm run db:migrate`.

## Both services

From Frontend/, run `npm run dev:all` to start Vite and both local API processes.

## Question search (RAG)

`/app/ask` ("Question Search" in the sidebar) calls an external RAG API through a server-side proxy, `POST /api/rag` (`Backend/server/rag.js`). The browser never sees the token.

Set these server-only variables (see `Backend/.env.example`; never prefix them with `VITE_` or commit real values):

- `RAG_API_URL` — base URL of the deployed RAG API.
- `RAG_API_TOKEN` — the same value as that API's `API_TOKEN`.

In development, leave `RAG_API_URL` empty to get a fixed sample response (mock mode; disabled in production). Run `npm run dev:all` from Frontend/ so `/api/rag` is proxied to the backend.

## Mock tests (question bank)

`/app/tests` builds practice and exam tests from the same external question bank (`RAG_API_URL` / `RAG_API_TOKEN`) through signed-in-only proxy routes under `/api/mocktest/*` (`Backend/server/routes/mocktest.js`). Finished attempts (ids and results only, never question text) are stored in the `mock_attempts` table, so run `npm run db:migrate` from Backend/ once (migration `0004_mock_attempts`). The routes need `DATABASE_URL`, and for local use `VITE_USE_DB=true` so you sign in against the real backend. With `RAG_API_URL` unset in development a small built-in fixture is served instead.

## Deployment

The root Vercel configuration builds Frontend and exposes Backend through a small root API function adapter. Configure server secrets in Vercel project environment settings. No deployment is performed by this repository setup.
