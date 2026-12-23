# Web

The Vite + React SPA. Ships the shadcn/ui component set, Tailwind, a theme provider, cookie-session
auth against `apps/api`, workspace switching, exercise management, routines, and workout sessions.

## Development

```bash
pnpm --filter @app/web dev
```

Runs on <http://localhost:8080>. `/api` is proxied to the API (see `vite.config.ts`), so the
session cookie stays first-party — set `VITE_API_PROXY_TARGET` if your API is not on port 3000.

## Testing and building

```bash
pnpm --filter @app/web test
pnpm --filter @app/web typecheck
pnpm --filter @app/web build
pnpm --filter @app/web preview
```

## Installed app

`vite-plugin-pwa` (configured in `vite.config.ts`) emits the web app manifest and a service worker.
The worker precaches the app shell only, never API responses, so the app opens without a connection
but its data does not. A new release waits for the user to accept a reload. `vite dev` serves no
worker; use `build` and `preview` to try it.

## Deployment

Deployed to Cloudflare Pages by the `deploy-web` job in `.github/workflows/ci.yml` on every merge to
`main`. `wrangler.toml` names the Pages project and sets `API_ORIGIN`, which
`functions/api/[[path]].ts` reads at request time to proxy `/api/*` to the API — that proxy is what
keeps the session cookie same-origin in production.

See `docs/deployment.md` for the required Cloudflare secrets and for deploying by hand.

## Where to start in a new project

- `src/constants.ts` — set `APP_NAME`.
- `index.html` — title, home-screen name (`apple-mobile-web-app-title`) and social metadata.
- `public/` — `favicon.svg`, `apple-touch-icon.png` and the `pwa-*.png` icons.
- `wrangler.toml` — Pages project name and `API_ORIGIN`.
