# Implementation status — V0.1

## Completed in this bootstrap

- Product/architecture baseline documented.
- Next.js App Router source scaffold.
- Supabase SSR auth wiring and GitHub OAuth entry/callback.
- GitHub public-repository adapter.
- Server-validated immutable challenge creation.
- Challenge close action.
- Explore, challenge, finding and reviewer-profile surfaces.
- Structured finding submission.
- Restricted-by-default Security findings.
- Comments.
- Atomic `submit_finding` RPC.
- Atomic `apply_finding_transition` state machine.
- Append-only `verification_events` database trigger.
- RLS policies for public vs restricted review data.
- Minimal product event instrumentation.
- README + first two-account acceptance scenario.

## QA performed in generation environment

- DOCX rendered and visually inspected on every page.
- Project structure invariant script passes.
- All TS/TSX files passed TypeScript transpiler syntax diagnostics.
- Secrets scan found no embedded service keys/tokens.

## Not executed here

The generation environment could not reach the npm registry, so dependencies could not be installed and `next build` / full typecheck / ESLint could not be executed. Run these immediately after unpacking:

```bash
npm install
npm run typecheck
npm run lint
npm run build
```

Then apply the Supabase migration and run the two-account acceptance test in `README.md`.
