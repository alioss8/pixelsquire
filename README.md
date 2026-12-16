# PixelSquire ⚔️

A habit tracker with a pixel-art knight that nudges you to finish your daily quests — and an **MCP server with OAuth 2.1**, so AI assistants like Claude can read and update your goals from the web, your phone or an autonomous agent.

**Live:** [pixelsquire-gamma.vercel.app](https://pixelsquire-gamma.vercel.app) · **AI coach agent:** [pixelsquire-coach](https://github.com/alioss8/pixelsquire-coach)

## What it does

- **PWA (Next.js):** goals ("quests"), daily check-ins, streaks, XP and levels, push notifications.
- **Goals with targets:** daily ("3 job applications a day"), weekly ("work out 4 times a week") or one-off. Check-ins count units; XP is earned only up to the target.
- **AI command bar:** type "I did my workout" in plain Turkish or English; Gemini classifies the intent and calls the same check-in logic as everything else.
- **Remote MCP server (`/api/mcp`):** 7 tools (list, create, update, delete, check in with a note, undo, weekly history) and a `weekly_review` prompt.
- **OAuth 2.1 for MCP clients:** add PixelSquire as a custom connector in Claude and manage your goals from claude.ai, the mobile app or background agents — no local setup.
- **Chrome extension (MV3):** the knight mascot appears on pages you visit (work in progress, local only for now).

## Architecture

```
 Claude (web, mobile, agents)        LangGraph coach agent (Python)
          │  OAuth 2.1 + PKCE                 │  device token
          └──────────────┬────────────────────┘
                         ▼  Streamable HTTP
               ┌───────────────────┐      ┌──────────────────────┐
  PWA ───REST──▶   Next.js on       │      │  /.well-known/*       │
  Extension ───▶   Vercel           │◀────▶│  /oauth/authorize     │
               │  /api/v1/*  /api/mcp│      │  /api/oauth/token     │
               └─────────┬─────────┘      └──────────────────────┘
                         │  lib/goals (shared business logic, unit-tested)
                         ▼
               PostgreSQL (Neon, Prisma) · web-push · Gemini
```

Every entry point — REST, the AI command bar and the MCP tools — calls the same functions in `apps/web/lib/goals.ts`. The rules themselves (does this check-in earn XP? is the goal archived? where does the week start?) live in `lib/goals-rules.ts` as pure functions with no database access, so they are fast to test.

## Design decisions

- **Business logic separated from I/O.** Check-in logic used to be duplicated in three places and had drifted apart. Moving it into one module with pure rule functions fixed a real bug and made it testable without a database.
- **Calculation in code, interpretation in the LLM.** The coach agent once called 4 of 7 days (57%) "steady" even though the rule says under 70% is behind. Instead of a bigger model, the server now computes the ratio and a status label (`[57% → behind]`); the model only writes the feedback. The case is locked in as a regression test.
- **OAuth 2.1 the current MCP way.** Client registration uses Client ID Metadata Documents (CIMD), which replaced Dynamic Client Registration in the 2026-07-28 MCP spec. PKCE (S256) is required. Tokens are stored as SHA-256 hashes (not JWTs) so access can be revoked instantly; access tokens last 1 hour, refresh tokens rotate on every use.
- **OAuth security checks are unit-tested:** exact `redirect_uri` matching, metadata documents copied to another URL, SSRF (no localhost, IPs or custom ports when fetching client metadata), open redirects, single-use codes with an atomic claim.
- **Two token types on one endpoint.** Device tokens (`deviceId.secret`) keep working for the Python agent; OAuth access tokens are used by Claude. The format tells them apart.
- **Migrations deploy themselves, safely.** The build runs `prisma migrate deploy` only when `VERCEL_ENV=production`, so preview builds of unmerged PRs never touch the production database. Migrations must be backward compatible because the old code runs for a few seconds after they apply.
- **Separate dev database.** Local development uses a Neon branch, so testing never touches real data.

## Tech stack

| Layer | Tech |
| --- | --- |
| Web + API | Next.js 16 (App Router, Route Handlers), React 19, Tailwind CSS |
| Database | PostgreSQL on Neon, Prisma 7 |
| MCP | `mcp-handler`, `@modelcontextprotocol/sdk`, zod |
| Auth | Device tokens, Google sign-in, OAuth 2.1 (PKCE, CIMD) |
| AI | Gemini (intent classification), LangGraph agent in a separate repo |
| Extension | Vite + Chrome MV3 + React |
| Monorepo | pnpm workspaces + Turborepo |
| Testing / CI | Vitest, GitHub Actions: lint → typecheck → test → build |
| Hosting | Vercel (web, cron), Neon (database) |

## Repository layout

```
apps/
  web/          Next.js: PWA, REST API, remote MCP server, OAuth
    lib/        goals-rules.ts (pure rules), goals.ts (DB), oauth*.ts, *.test.ts
  extension/    Chrome MV3 extension (mascot)
  mcp/          legacy local stdio MCP server (being retired in favour of /api/mcp)
packages/
  shared/       zod schemas shared by apps
```

## Desktop pet

`apps/desktop` is a Tauri v2 app (Windows first): a pixel knight that lives on top of your desktop, patrols the taskbar, shows your quests, celebrates check-ins, keeps watch during focus blocks, sleeps by a campfire and brings the weekly review on Sunday evening. It signs in with OAuth 2.1 + PKCE over a loopback redirect. See [`apps/desktop/README.md`](apps/desktop/README.md).

```bash
pnpm --filter desktop tauri dev     # needs Rust + MSVC Build Tools
pnpm --filter desktop tauri build   # Windows installer (unsigned)
```

## Connect it to Claude

1. In Claude, add a custom connector with the URL `https://pixelsquire-gamma.vercel.app/api/mcp`.
2. Click connect: you sign in with Google and approve access on PixelSquire's consent screen.
3. Ask Claude things like "How did my week go?" or "Check in my workout: 30 push-ups".

## Running locally

Requires Node.js 22+ and pnpm 11+.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env   # point DATABASE_URL at a dev database
cd apps/web && npx prisma migrate dev && cd ../..
pnpm turbo dev
```

Checks (the same ones CI runs):

```bash
pnpm turbo lint typecheck test
```

## Roadmap

- [x] PWA, streaks, XP, push notifications
- [x] Goals with daily / weekly / one-off targets and check-in notes
- [x] Remote MCP server with OAuth 2.1, used from Claude
- [x] Unit tests and CI
- [ ] Retire the local stdio MCP server and API-key auth
- [ ] Timed reminders (push at the time you planned a goal)
- [ ] Proactive coach: weekly review delivered by push every Sunday
- [ ] Chrome extension: production API, account linking

---

Built by [Ali Osman Ilık](https://github.com/alioss8).
