# PixelSquire ⚔️

**English** · [Türkçe](README.tr.md)

A goal tracker that you and your AI assistant can both use. You set goals and check them off; at the end of the week the app works out what went well and what slipped, and the AI explains it in plain words. **The code does the maths, the model only interprets it.**

**[Try it live](https://pixelsquire-gamma.vercel.app)** (no sign-up needed) · **[The coach agent](https://github.com/alioss8/pixelsquire-coach)** (Python, LangGraph)

![Home screen with the command bar, the goals page and the weekly report](docs/images/ekranlar.png)

<sub>Home, goals and weekly report on a phone, with sample data. The interface is in Turkish.</sub>

## Why it may be worth a look

- **Checks AI output instead of trusting it.** A model once called 4 of 7 days "steady" although the rule says under 70% is behind. The ratio and the label are now computed on the server, and the case is a regression test.
- **One set of rules, four ways in.** The web app, the AI command bar, Claude (MCP) and the Python agent all go through the same tested functions.
- **A remote MCP server with its own OAuth 2.1 server.** 7 tools, PKCE, rotating refresh tokens and SSRF protection, connected to Claude in daily use.

## What it does

- **Goals:** daily ("3 job applications a day"), weekly ("work out 4 times a week") or one-off, with streaks, XP and an optional reminder time for each goal.
- **Weekly report:** days, ratios and a status for every goal, a short AI comment and a push notification on Sunday evening.
- **AI command bar:** type "I did my workout"; Gemini turns it into structured JSON and the app runs the same check-in code as everywhere else.
- **Claude connection:** list, create, update, delete, check in with a note, undo and read the week's history from claude.ai or the phone.
- **Private diary:** one entry a day. It is never sent to an AI and is not available through MCP.
- **Chrome extension and desktop pet:** in progress, not published yet.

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
- **The AI comment is rewritten only when it has to be.** The weekly comment is stored with a hash of its numbers and rules. If either changes it is generated again; otherwise the saved one is shown, so the text stays stable and calls are not wasted.
- **Private means private in code.** The diary accepts only the browser session. MCP keys, OAuth clients, the extension and the coach agent all get a 401.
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
| AI | Gemini (command bar, weekly comment), LangGraph agent in a separate repo |
| Extension | Vite + Chrome MV3 + React |
| Monorepo | pnpm workspaces + Turborepo |
| Testing / CI | Vitest, GitHub Actions: lint → typecheck → test → build |
| Hosting | Vercel (web), Neon (database), external scheduler for push notifications |

## Repository layout

```
apps/
  web/          Next.js: PWA, REST API, remote MCP server, OAuth
    lib/        goals-rules.ts (pure rules), goals.ts (DB), oauth*.ts, *.test.ts
  extension/    Chrome MV3 extension (mascot)
  desktop/      Tauri desktop pet (in progress)
  mcp/          legacy local stdio MCP server (being retired in favour of /api/mcp)
packages/
  shared/       zod schemas shared by apps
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

## How I build it

I work with Claude Code. I decide what to build and how the parts fit together, review each change and merge it through a pull request; CI runs lint, type checks and tests on every one. The rules the AI has to follow are in [CLAUDE.md](CLAUDE.md).

## Roadmap

- [x] Goals with targets, streaks, XP and push notifications
- [x] Remote MCP server with OAuth 2.1, used from Claude
- [x] Reminder time for each goal, weekly report with a Sunday push
- [x] Private diary
- [ ] Several reminder times for one goal
- [ ] Build a challenge from your existing goals
- [ ] Publish the Chrome extension
- [ ] Retire the local stdio MCP server and API-key auth

---

Built by [Ali Osman Ilık](https://github.com/alioss8) · [aliosmanilik.dev](https://www.aliosmanilik.dev/)
