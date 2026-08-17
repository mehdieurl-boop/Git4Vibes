# Git4Vibes MVP

> **Build with AI. Improve with people.**

First vertical MVP for a community review layer around AI-assisted software creation.

## What is implemented

- GitHub OAuth through Supabase Auth.
- Public personal GitHub repository discovery.
- Review Challenge creation from a commit/branch/tag or PR number.
- Immutable `target_sha` resolution on the server.
- Public challenge exploration and owner challenge closure.
- Structured findings with category, impact, evidence and code location.
- Security findings restricted by default.
- Atomic finding submission + append-only `FINDING_SUBMITTED` event.
- Atomic verdict/resolution state transitions + verification ledger.
- Comments attached to findings.
- Optional patch PR link.
- Reviewer profile based on visible factual outcomes.
- Minimal product event instrumentation.

## Architecture

```text
GitHub public REST API
        ↓
Next.js + TypeScript
        ↓
Supabase Auth + PostgreSQL + RLS
```

GitHub remains the source of truth for code. Git4Vibes stores review truth only.

## Local setup

### 1. Install dependencies

```bash
npm install
```

The repository intentionally uses `latest` package tags in this bootstrap because it was generated in an environment without npm registry access. After the first successful install, commit the generated `package-lock.json` to freeze the versions you tested.

### 2. Create a Supabase project

Copy `.env.example` to `.env.local` and fill:

```text
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
SUPABASE_SERVICE_ROLE_KEY=...
```

Apply `supabase/migrations/0001_initial.sql` using the Supabase SQL editor or CLI.

### 3. Configure GitHub login in Supabase

In Supabase Authentication → Providers → GitHub, configure a GitHub OAuth App. For local development, the callback URL is the callback URL Supabase shows for your project; Git4Vibes then receives the session at `/auth/callback`.

The app **does not persist GitHub user OAuth tokens in V0**. `SUPABASE_SERVICE_ROLE_KEY` is server-only and is used only for trusted challenge/repository mutations after GitHub ownership and target validation; it must never be exposed to the browser.

### 4. Optional GitHub server token

Public API calls work without a token for a tiny alpha. If rate limits become annoying, set `GITHUB_API_TOKEN` to a server-side token. Never prefix it with `NEXT_PUBLIC_`.

### 5. Run

```bash
npm run dev
```

Open `http://localhost:3000`.

## First manual acceptance test

Use two GitHub accounts, A and B.

1. A signs in and publishes one of A's public repositories.
2. Confirm the challenge stores an exact SHA.
3. A cannot submit a finding on A's own challenge.
4. B submits a normal finding; `FINDING_SUBMITTED` appears in `verification_events`.
5. A confirms it; the finding becomes `confirmed / unresolved` and `FINDING_CONFIRMED` is appended.
6. A marks it fixed; `FINDING_FIXED` is appended.
7. B submits a Security finding; a third unrelated logged-in account must not be able to read it.
8. Change the GitHub branch/PR. The original challenge SHA must remain unchanged.

## Current MVP limitations

- Public repositories only.
- Repo must be personally owned by the signed-in GitHub username.
- No organization/collaborator ownership.
- No private repositories.
- No GitHub webhook synchronization yet (patch merge state is not auto-refreshed).
- Disputed findings require a moderator account (`profiles.role = moderator`) to resolve through the RPC; moderator UI is not built yet.
- No marketplace, payments, leaderboard or reputation score.

## Product baseline

See `docs/PRODUCT_BASELINE.md` and the separate `Git4Vibes_Product_Architecture_Brief_V1.docx` deliverable.
