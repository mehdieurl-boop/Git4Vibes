# Git4Vibes — MVP baseline

**Positioning:** Build with AI. Improve with people.

Git4Vibes is the community layer for vibe coding: builders publish an immutable GitHub snapshot, humans submit structured findings, maintainers verify the outcome, and reviewer history is built from real events rather than likes or XP.

## MVP loop

`Publish → Review → Verify → Improve → Reputation`

## GitHub boundary

GitHub owns code, commits, PRs, CI and merges. Git4Vibes owns Review Challenges, findings, evidence, discussion, verification events and reviewer history.

V0 supports **public personal repositories only** and does not persist GitHub user tokens. Private/org repositories are a later GitHub App phase.

## Review target

Every challenge stores a commit SHA. A pull request can be the source, but its head SHA is frozen at publication time.

## Finding outcomes

Verdict: `pending | confirmed | rejected | duplicate | disputed`

Resolution (confirmed only): `unresolved | fixed | wont_fix`

Security findings are `restricted` by default.

## Reputation

No global score in V0. Profiles expose factual, inspectable outcomes: submitted, confirmed, rejected, duplicates, distinct repositories and category breakdowns.

The strategic table is `verification_events`, an append-only event ledger.

## Explicitly deferred

Private repos, org repos, payments, marketplace, bounties, chat, Git hosting, IDE, code execution, AI-origin detection, mandatory AI scans, matching, leaderboards, /100 scores, mobile and B2B API.
