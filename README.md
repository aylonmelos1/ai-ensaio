# AI-Ensaio (backend)

## Dev (Postgres + API)

1. Start Postgres:
   - `docker compose up -d`
2. Configure env:
   - `cp .env.example .env`
3. Run migrations:
   - `npx prisma migrate dev --name init`
4. Start API:
   - `npm run dev`
5. Start worker (stub geração):
   - `npm run worker`

Docs:
- `docs/plano_site_fotos_ia.md`

## Deploy (Cloudflare Worker proxy)

Recommended: serve the frontend on a Cloudflare Worker and proxy `/api/*` to this backend.

Backend env (important):
- `BASE_URL`: public app URL (the Worker domain). Used to build absolute URLs.
- `TRUST_PROXY=1`: when behind Cloudflare/reverse proxy (so Express respects `X-Forwarded-*`).
- Optional `CORS_ORIGINS`: comma-separated allowlist (usually not needed with same-origin proxy).
- Logging:
  - `LOG_TYPE=json|pretty` (default: `json` in production, `pretty` otherwise)
  - `LOG_LEVEL=silly|trace|debug|info|warn|error|fatal` (default: `info` in production, `debug` otherwise)

DB + seed (prod):
- Apply migrations: `npm run db:deploy`
- Import prompts (idempotent): `npm run import:prompts:nanobanana -- --limit 500 --max-pages 10 --category "Photo Prompt"`
