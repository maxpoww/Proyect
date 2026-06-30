# Mentor — landing (Phase 0)

Cinematic landing page for the Mentor AI college-journey agent.
Single visible route (`/`) + a Phase-0 waitlist API stub.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript 6
- Tailwind 4 (CSS-first via `@theme {…}` in `src/styles/globals.css`)
- Framer Motion 12, Lenis (smooth scroll)
- Zod 4, Biome 2 (lint + format)

Full design DNA + scoping rules live in [`CLAUDE.md`](./CLAUDE.md).

## Prerequisites

- Node ≥ 22
- pnpm ≥ 10

## Setup

```bash
pnpm install
cp .env.example .env.local   # set NEXT_PUBLIC_SITE_URL for OG/sitemap
```

## Scripts

| Command          | Purpose                                                       |
| ---------------- | ------------------------------------------------------------- |
| `pnpm dev`       | Dev server with Turbopack on http://localhost:3000            |
| `pnpm build`     | Production build into `.next-prod/` (separate from dev dir)   |
| `pnpm start`     | Serve the production build from `.next-prod/`                 |
| `pnpm typecheck` | `tsc --noEmit`                                                |
| `pnpm lint`      | `biome check .`                                               |
| `pnpm format`    | `biome format --write .`                                      |
| `pnpm fix`       | Apply Biome auto-fixes                                        |

`build` and `dev` write to **separate** `.next-prod/` and `.next/` directories
so they can run simultaneously without clobbering each other.

## Routes

| Path             | Notes                                                |
| ---------------- | ---------------------------------------------------- |
| `/`              | Landing                                              |
| `/api/waitlist`  | POST endpoint (Zod-validated, rate-limited, 501 stub) |
| `/logo`          | Wordmark whiteboard — **dev only**, 404 in prod      |
| `/shapes`        | Hero geometry whiteboard — **dev only**, 404 in prod |

`/sign-in` is rendered as a disabled CTA (Phase-1 work).

## Project structure

See `CLAUDE.md` §2 for the canonical layout. Folders with only a
`.gitkeep` are Phase-1+ scaffolding (kept so the structure is honored
when those slots are wired).
