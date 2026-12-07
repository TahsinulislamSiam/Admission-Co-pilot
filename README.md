# Admission Copilot BD

Full-stack admission guidance and practice platform for HSC students in Bangladesh. The repository uses npm workspaces for the Vite/React frontend, Express/Postgres backend, and seed data shared by both.

## Structure

- `Frontend/` ? React application, public assets, frontend configs/scripts, and public environment settings.
- `Backend/` ? Express API, database schema/migrations, backend scripts, Neon/Drizzle config, and private environment settings.
- `Shared/` ? seed data consumed by the frontend mocks and backend assistant/seed scripts.
- `api/` ? thin Vercel function adapter; Vercel discovers functions here.
- `scripts/` ? root development orchestration.

## Install and run

Run `npm install` once from the repository root. Then run `npm run dev` for the frontend, `npm run dev:server` for the API, or `npm run dev:all` for both. After the root install, `cd Frontend && npm run dev` and `cd Backend && npm run dev` also work.

Root commands include `npm run build`, `npm run lint`, `npm test`, `npm run db:check`, and `npm run api:matrix`. Backend is plain JavaScript with no compilation step; `npm run check --workspace @admission-co-pilot/backend` syntax-checks the server entry modules.

## Environment files

Copy `Frontend/.env.example` to `Frontend/.env` for `VITE_*` settings. These are public build-time values and must not contain credentials. Copy `Backend/.env.example` to `Backend/.env` for Gemini/OpenAI and database credentials. Actual `.env` files are ignored by Git.

## Deployment

Deploy the repository root as one Vercel project. The root workspace lockfile installs all workspaces; `vercel.json` publishes `Frontend/dist`, while `/api/*` uses the Express function adapter. See [`docs/vercel-deployment.md`](docs/vercel-deployment.md).
