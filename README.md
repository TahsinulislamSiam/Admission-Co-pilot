# ADMISSION-CO-PILOT

The application is split into independently installable Frontend and Backend packages. Shared seed fixtures live in Shared/fixtures.

## Frontend

Run `npm install`, `npm run dev`, `npm run build`, `npm test`, or `npm run lint` from Frontend/.

## Backend

Run `npm install`, `npm run dev`, `npm test`, or `npm run lint` from Backend/. Copy `.env.example` to `.env` and configure server credentials locally. Database commands include `npm run db:check`, `npm run db:generate`, and `npm run db:migrate`.

Admin sign-in is set by `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `Backend/.env`: `npm run db:seed` creates or updates that account (password bcrypt-hashed, an existing account with the address is promoted, otherwise the seeded admin is renamed so its history stays attached). The demo build uses the same address; the student demo account stays `student@example.com`.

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

## Live private-university fees

`Shared/fixtures/seed/private.json` holds curated *estimated* total-degree cost ranges, which go stale as universities revise their schedules. The private-university pages therefore also show a **live fee check**: on each visit the API server reads the university's own published fee page and returns the programme-level figures it finds, with a timestamp.

The browser calls `GET /api/universities/private/fees` and `GET /api/universities/private/:id/fees` (`Backend/server/routes/fees.js`). Parsing lives in `Backend/server/lib/universityFees.js`: one small parser per site, each validated against a captured page in `Backend/server/lib/__fixtures__/fees/`. Pages are cached in memory for six hours, a failed refresh serves the last good copy, and nothing is estimated — if a page cannot be read the panel says so and the stored estimate stands.

Currently readable: AIUB, East West, Southeast (fetched directly), plus AUST, DIU and UIU (rendered through a page reader because those sites only build their tables in a browser). NSU, BRAC, IUB and BUBT block automated readers, so they report `manual` with a link to the official page.

Server-only settings (see `Backend/.env.example`):

- `FEE_READER_URL` — page renderer used for the browser-only sites. Unset means the default public reader; set it to your own to keep traffic in-house, or to an empty value to disable those sources.
- `FEE_REFRESH_TOKEN` — shared secret that lets `?refresh=1` bypass the six-hour cache (sent in the `x-fee-refresh-token` header).

After a site redesign its parser needs a new baseline: `cd Backend && node scripts/capture-fees.mjs aiub` re-saves the fixture, then `npm test` shows what the parser now reads.

## Rankings (QS World University Rankings)

The ranking section no longer depends on anyone typing positions: `Backend/server/lib/qsRankings.js` reads the **QS World University Rankings** slice for Bangladesh and the page shows it (`GET /api/rankings/qs`, `Backend/server/routes/qsRankings.js`).

How it stays current, with no cron job:

1. the module finds the node id of the live edition on the QS rankings page, so a new edition is picked up on its own;
2. it downloads that edition's published data file and keeps the Bangladesh rows;
3. results are cached for 24 hours server-side and polled every 6 hours by the browser, so a page view is almost always a cache hit.

Each row carries the QS band (`=600`, `711-720`, `1401+`), the QS score and a link to the university's QS profile. The `rank` column is the order inside Bangladesh, computed from the QS order. QS rows are matched to our own university records (public/private, short name, city); a university QS ranks but we do not carry still appears, with no type badge, and nothing is invented for a university QS does not rank.

If QS is unreachable the endpoint answers with the last good copy (marked stale); if there is none, the page falls back to the admin-maintained rows in the `rankings` table and says so.

Settings (see `Backend/.env.example`): `QS_RANKING_NID` / `QS_RANKING_EDITION` pin the edition only for when the discovery page is blocked, and `QS_READER_URL` sets the page renderer used to read that page.

## Video lessons

The Video section ships with fourteen public YouTube lessons (`Shared/fixtures/seed/videos.js`), so it is never empty on a fresh install. They are ordinary rows in the `videos` table, grouped by subject (math, physics, chemistry, english, general knowledge and motivation) and played in a YouTube embed.

`npm run db:seed` from `Backend/` upserts them on their ids, so re-running never duplicates them. Admins add and remove lessons from Admin → Videos: the form accepts a full YouTube share link (the `?si=` tracking parameter is ignored) and stores only the 11-character video id.

## Written exams

`/app/written-exams` sits right after the mock tests. A student opens a practice paper, reads the written questions and **writes the answers by hand**, then scans every page into one PDF and uploads it. An admin opens the PDF from Admin → Written exams and records marks and feedback, which the student sees on the paper page.

Server side (`Backend/server/routes/written.js`, mounted at `/api/written`, every route needs a signed-in user):

- `GET /papers`, `GET /papers/:id` — published papers with their questions and the caller's submission
- `POST /papers/:id/submission` — the PDF arrives as a **raw `application/pdf` body**; the `%PDF-` signature is checked, 8 MB is the ceiling, and a new upload replaces the previous sheet (which clears any earlier review)
- `GET /submissions` (`?all=1` for admins), `GET /submissions/:id/file` (owner or admin), `DELETE /submissions/:id`
- `PATCH /admin/submissions/:id` — marks and feedback; `POST /admin/papers` — add a paper with its questions

Storage: `written_papers`, `written_questions`, `written_submissions` and `written_files` (migration `0005_written_exams`). The PDF bytes live in their own table so listing submissions never pulls megabytes. Three practice papers ship in `Shared/fixtures/seed/writtenExams.js`; `npm run db:seed` loads them.

In demo mode (MSW) the same flow works, but the sheet stays in the browser and is not downloadable.

## Deployment

The root Vercel configuration builds Frontend and exposes Backend through a small root API function adapter. Configure server secrets in Vercel project environment settings. No deployment is performed by this repository setup.
