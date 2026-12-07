# Deploying on Vercel

Import the repository as one Vercel project with the repository root (`.`) as the project root. The root npm workspace installs Frontend, Backend, and Shared; `vercel.json` builds the Frontend workspace and publishes `Frontend/dist`. The root `api/[...path].js` adapter forwards `/api/*` requests to the Express app in Backend.

Set these in Vercel Project Settings > Environment Variables for Production and Preview as needed:

- `VITE_API_BASE_URL=/api`
- `VITE_ENABLE_MOCKS=false`
- `VITE_ASSISTANT_MODE=live` when live Gemini responses are wanted
- `DATABASE_URL` for Neon/Postgres API access
- `GEMINI_API_KEY` for live assistant responses

Vite embeds `VITE_*` values during the frontend build, so redeploy after changing them. Keep credentials unprefixed. Vercel does not read the local `Frontend/.env` or `Backend/.env`; configure the same variable names in the Vercel dashboard. Vercel provides a `*.vercel.app` URL. Add a separately owned custom domain in the project's Domains settings if wanted.
