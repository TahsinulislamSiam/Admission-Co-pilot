# ADMISSION-CO-PILOT

The application is split into independently installable Frontend and Backend packages. Shared seed fixtures live in Shared/fixtures.

## Frontend

Run `npm install`, `npm run dev`, `npm run build`, `npm test`, or `npm run lint` from Frontend/.

## Backend

Run `npm install`, `npm run dev`, `npm test`, or `npm run lint` from Backend/. Copy `.env.example` to `.env` and configure server credentials locally. Database commands include `npm run db:check`, `npm run db:generate`, and `npm run db:migrate`.

## Both services

From Frontend/, run `npm run dev:all` to start Vite and both local API processes.

## Deployment

The root Vercel configuration builds Frontend and exposes Backend through a small root API function adapter. Configure server secrets in Vercel project environment settings. No deployment is performed by this repository setup.
