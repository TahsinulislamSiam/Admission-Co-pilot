# Deploying Admission Co-pilot on Vercel (Free / Hobby)

Status note: this file was written locally and is **not committed or pushed**.

The repo is already Vercel-shaped: `vercel.json` builds `Frontend/dist`, and
`api/[...path].js` proxies `/api/*` into the Express app. Nothing in the code has
to change to deploy. What you must do is: pick a deploy route, set env vars,
seed the database, and verify.

---

## 0. What Vercel Free (Hobby) gives you

| Resource | Hobby |
| --- | --- |
| Price | $0 |
| Fast data transfer | 100 GB / month |
| Function invocations | 1,000,000 / month |
| Function max duration | 300 s (60 s on older accounts) |
| Function memory | 2 GB / 1 vCPU |
| Build minutes | 6,000 / month |
| Deployments per day | 100 |
| Custom domains | 50 per project, free SSL |
| Runtime logs | 1 hour retention |
| **Commercial use** | **Not allowed** — Hobby is personal / learning / non-commercial only |

If this project becomes a paid or commercial product you need Pro ($20/seat/mo).
For a student/university project, Hobby is fine.

Needed services (both free):
- Vercel Hobby — hosting + serverless API
- Neon free tier (or any Postgres) — database

---

## 1. Pre-flight checks (already verified locally)

- `npm run build` succeeds and writes `Frontend/dist` (checked, 16 s, exit 0).
- `package-lock.json` is committed at the repo root, so Vercel's `installCommand: npm ci` works.
- No `.env` file is tracked by git; `Backend/.env` and `Frontend/.env` are local only.
- Backend never reads files from disk, so the read-only serverless filesystem is fine.
- Frontend falls back to `VITE_API_BASE_URL || '/api'`, so same-origin API calls work.

Local secrets you must copy into Vercel **manually** (Vercel ignores your local `.env`):
from `Backend/.env` → `GEMINI_API_KEY`, `DATABASE_URL`; from `Frontend/.env` → the `VITE_*` values.

---

## 2. Choose a deploy route

### Route A — Vercel CLI from this folder (recommended: nothing touches your git repo)

Use this when the GitHub repo belongs to someone else, or when you do not want any
commit/push. Vercel uploads the folder directly.

```bash
cd "E:/Shihab/Web Development/Admission-Co-pilot"

# 1. log in (opens browser once)
npx vercel@latest login

# 2. link this folder to a Vercel project (creates it on first run)
npx vercel@latest link          # accept default project name, root = .

# 3. add env vars (repeat for each; choose Production + Preview)
npx vercel@latest env add VITE_API_BASE_URL production      # value: /api
npx vercel@latest env add VITE_ENABLE_MOCKS production      # value: false
npx vercel@latest env add VITE_ASSISTANT_MODE production    # value: live
npx vercel@latest env add GEMINI_API_KEY production
npx vercel@latest env add GEMINI_MODEL production           # value: gemini-flash-lite-latest
npx vercel@latest env add DATABASE_URL production

# 4. deploy to production
npx vercel@latest --prod
```

`vercel env add` asks for the value interactively; `DATABASE_URL` is your Neon
connection string. Add the same vars for the `preview` environment if you want PR
previews to work.

Re-deploy with `npx vercel@latest --prod` after any change. `VITE_*` values are baked
into the JS bundle at build time, so changing them requires a new deployment.

### Route B — Dashboard import from GitHub (enables auto-deploy on push)

Use this only if the repo is yours (or you are a member of the owning org).

1. <https://vercel.com/new> → **Import Git Repository** → pick
   `TahsinulislamSiam/Admission-Co-pilot`. If it is not listed, either install the
   Vercel GitHub App for that account or fork it to your own account first.
2. Configure the project **exactly** like this:
   - **Framework Preset:** `Other` (do **not** leave it on "Vite" — that would look
     for `dist/` at the repo root instead of `Frontend/dist`)
   - **Root Directory:** `.` (empty / repo root — npm workspaces need this)
   - **Build Command:** `npm run build` (comes from `vercel.json`)
   - **Output Directory:** `Frontend/dist` (comes from `vercel.json`)
   - **Install Command:** `npm ci` (comes from `vercel.json`)
3. Expand **Environment Variables** and add, for Production (and Preview):

   | Name | Value | Notes |
   | --- | --- | --- |
   | `VITE_API_BASE_URL` | `/api` | public, baked into the bundle |
   | `VITE_ENABLE_MOCKS` | `false` | turn MSW mocks off in production |
   | `VITE_ASSISTANT_MODE` | `live` | use real Gemini for the assistant |
   | `GEMINI_API_KEY` | `...` | secret, no `VITE_` prefix |
   | `GEMINI_MODEL` | `gemini-flash-lite-latest` | optional |
   | `DATABASE_URL` | `postgresql://...neon.tech/...?sslmode=require` | secret |
   | `ALLOWED_ORIGINS` | `https://<your-app>.vercel.app` | optional; same-origin calls do not need CORS |

4. **Deploy.**

After the project exists, any `git push` to `main` auto-deploys — which is exactly why
Route A is the safer choice for you.

---

## 3. Database setup (do it once, from your machine)

Vercel cannot run seed scripts; run them locally against the production database URL.

```bash
# 1. Neon dashboard -> create project -> copy the POOLED connection string
#    (host contains "-pooler"), with ?sslmode=require

# 2. put it in Backend/.env as DATABASE_URL, then:
npm run db:check --workspace @admission-co-pilot/backend   # connectivity
npm run db:tables                                         # create/migrate tables
npm run db:seed                                           # core seed data
npm run db:seed:rankings
npm run db:seed:professors
```

Notes
- Use the **pooled** Neon host in `DATABASE_URL`; the serverless driver opens a
  WebSocket per cold start and the pooled endpoint absorbs that.
- Keep `DATABASE_POOL_MAX` small (default 5) on the free tier.
- If you see "too many connections" under load, set `neonConfig.poolQueryViaFetch = true`
  in `Backend/server/db/index.js` (not done — code untouched).

---

## 4. Verify the deployment

```bash
BASE=https://<your-app>.vercel.app

curl -s $BASE/api/health          # expect {"ok":true,...}
curl -s $BASE/api/db/health       # expect {"ok":true}
curl -s $BASE/api/assistant/health
```

Then in a browser:
1. Open `$BASE` → landing page renders.
2. Hard-refresh a deep link (e.g. `$BASE/dashboard`) → must still render (SPA rewrite).
3. Open the assistant and send one message → checks `GEMINI_API_KEY`.
4. Register/login → checks `DATABASE_URL` + `bcryptjs` in the serverless function.

If `/api/health` returns 503 with `database.ok:false`, `DATABASE_URL` is missing or wrong
in **the environment you deployed to** (Production vs Preview).

---

## 5. Common failures and fixes

| Symptom | Cause | Fix |
| --- | --- | --- |
| Build error: `No Output Directory named "dist"` | Framework preset detected as Vite | Set Framework Preset to **Other** |
| Build error: workspace package not found | Root Directory was set to `Frontend` | Set Root Directory to repo root `.` |
| 404 on every `/api/*` | `api/` folder not uploaded / root dir wrong | Deploy from repo root |
| Blank page after refresh on a sub-route | rewrite missing | `vercel.json` rewrites already handle it; check the file was deployed |
| `databaseNotConfigured` (503) | `DATABASE_URL` not set for that environment | Add it, redeploy |
| Mock data in production | `VITE_ENABLE_MOCKS` not `false` at build | Set it, redeploy (build-time value) |
| Assistant says not configured | `GEMINI_API_KEY` missing | Add, redeploy |
| `npm ci` fails: lockfile out of sync | someone edited a `package.json` without `npm install` | run `npm install` at root, commit the lockfile |

---

## 6. Custom domain (free)

Vercel project → **Settings → Domains → Add**, then point the domain's DNS at Vercel
(`A 76.76.21.21` for apex, `CNAME cname.vercel-dns.com` for `www`). SSL is automatic.
On Hobby the domain must be yours; add it as a project domain, not a team domain.

---

## 7. Cost guardrails on the free tier

100 GB bandwidth and 1M invocations are generous for a student project, but:
- large static assets (videos, PDFs) should go to a CDN/bucket, not the bundle;
- the assistant route is the only expensive path — keep `ASSISTANT_RATE_LIMIT` (default 20/min
  per IP) in place;
- logs are kept 1 hour on Hobby, so screenshot errors while they are live.

---

## 8. Two fixes that were required after the first successful deploy

The first deploy went live but `/api/*` was broken. Both fixes are in `vercel.json`
(local, uncommitted at the time of writing):

1. **The SPA catch-all rewrite swallowed the API.** `{"source": "/(.*)"}` matches
   `/api/health` too, so it returned `index.html` instead of JSON. Fixed with a
   negative lookahead:
   `{"source": "/((?!api/).*)", "destination": "/index.html"}`

2. **Vercel only routed one path segment to the catch-all function.** The function
   deployed as `api/[...path]` served `/api/health` but returned Vercel's own 404 for
   `/api/db/health`. Vercel's docs require an explicit splat rewrite, so this rule is
   now first in the array:
   `{"source": "/api/:path*", "destination": "/api/[...path]"}`

Final `vercel.json` rewrites block:

```json
"rewrites": [
  { "source": "/api/:path*", "destination": "/api/[...path]" },
  { "source": "/((?!api/).*)", "destination": "/index.html" }
]
```

Note: `vercel link` also rewrote `installCommand`/`buildCommand` in `vercel.json` and
added `$schema`. Both work, but commit the file yourself if you ever deploy from Git,
otherwise the next Git-driven build will not have these fixes.
