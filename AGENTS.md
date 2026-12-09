# AGENTS.md: rules for every AI agent on StudyFlow

Read this first. It applies to Claude Code / Claude Desktop, Google Antigravity and any other agent.
The repository is the source of truth, not any chat. Never restart or re-architect the project because a new agent took over.

Memory files (keep them current):
- `PROJECT_CONTEXT.md`: stack, structure, features (what exists).
- `TASKS.md`: active, pending and done work, plus the exact next action.
- `decisions.md`: technical decisions and why (append, never rewrite).
- `CHANGELOG_AI.md`: one entry per work session or handoff.
- `docs/`: deeper docs (ARCHITECTURE, SECURITY, APP-CHECK, CLOUDFLARE, THEMES-AND-PREFERENCES, LATER ...).

## Project in one paragraph
StudyFlow is a calm, phone-first study planner for Kenyan university students (assignments, timetable, notes, courses, grades, focus timer). Owner: Derek. Live: https://app-beta-lilac-23.vercel.app (every merge to `main` deploys). Repo `J-Derek/studyflow`, app in `app/`. Explain things to Derek in plain, short English.

## Working rules
1. One branch and one PR per task, from the latest `origin/main`. Never push to `main`.
2. You may push your own task branch and open a PR. Merging is done only by the agent Derek names (today Claude), only when every GitHub check is green, pinned to the head commit: `gh pr merge N --squash --match-head-commit <sha>`. Antigravity does not merge. Never force-push, delete branches, or discard changes you did not make, without Derek's say-so.
3. Keep PRs small. After a squash merge, branch the next PR from the new `main`.
4. Smallest complete change: reuse existing components and helpers, add nothing nobody asked for, add one test for new logic, update every spec you break (keep what the spec checks; fix the page, not the test).
5. Never stage or commit `scripts/`, `promo-video/`, `.wrangler/`, or local notes files such as `ANTIGRAVITY-BRIEF.md`, `HANDOFF-NEXT.md`, `KILO-CLINE-TASKS.md`.
6. Before committing, check `git branch --show-current`; after pushing, check `git ls-remote origin <branch>`. A branch used by a `.claude/worktrees/*` folder cannot be checked out elsewhere: work in that folder.
7. Many files use CRLF; keep line endings (no blind `sed -i`).
8. No emoji in the UI, no marketing fluff, no invented statistics. Phone first: check 360x640 and desktop, all five looks (Light, Paper, Dark, Dusk, Device), 44px tap targets, reduced motion, `aria-label` plus tooltip on icon-only buttons.

## Security and access (hard limits)
- Never type, paste or commit passwords, API keys, tokens or card details. Derek creates keys, does payments, sign-ins and verification codes.
- Never change Firebase, Vercel, Cloudflare or Google Cloud settings yourself; tell Derek the exact clicks.
- Firestore rules (`firestore.rules`): never loosen a rule to pass a test. If a PR changes rules, say so loudly in the PR. Derek deploys rules by hand BEFORE the merge:
  `.\app\node_modules\.bin\firebase.cmd deploy --only firestore:rules --project studyflow-app-8f038`
- App Check is registered but **Enforce is off** until Firestore shows mostly verified traffic (`docs/APP-CHECK.md`). Do not enforce it.

## Checks (run in `app/`)
```
npx tsc -b
npm test            # vitest
npm run lint        # oxlint, 0 errors required
npm run test:rules  # Firestore rules (emulator)
npm run test:e2e    # Playwright, emulators on 8080 and 9099
```
Full e2e usually cannot run locally (Windows paging-file memory). Run tsc, test and lint, push, and let CI run e2e. Never kill processes you did not start. The Firebase CLI is only at `app/node_modules/.bin/firebase.cmd`.
CI jobs: lint/types/unit/build, Firestore rules, Account isolation (full e2e, about 20 min), Safari smoke, Vercel preview.
Known flaky e2e: `signed-in-reload:101`, `profile-sync:50`, `one-off-and-semester:125`, `timetable-first-row`, `profile-picture`, `kinds-progress`, `repeat-weekly`, `account-isolation` (sign-out across tabs). Rerun the failed job once (`gh run rerun <id> --failed`); failing twice means a real bug.

## Gotchas
- Stacked PRs conflict after a squash merge: retarget with `gh pr edit N --base main`, merge `origin/main` in, take main's side for already-merged parts.
- Before merging an old PR, update it: `gh api -X PUT repos/J-Derek/studyflow/pulls/N/update-branch`.
- Phone layout changes can break `phone-layout`, `phone-360`, `header-fits`, `timetable-first-row`. Rows need `flex-wrap` and `min-w-0`.
- Specs find buttons by accessible name; keep name order (title, then time). An `aria-label` must contain the visible text (axe `label-content-name-mismatch`).
- `public/_headers` (Cloudflare) and `vercel.json` must send identical headers; a unit test checks it.
- Headless Chromium downloads blob PDFs instead of rendering them; tests use the download event.
- Network errors (`ENOTFOUND`, `TLS handshake timeout`) are not CI failures: retry.

## Project memory is mandatory (every task, however small)
The memory files are part of the work. A task is not done until they match the code.

### Before you start
1. Read `AGENTS.md`, `PROJECT_CONTEXT.md` and `TASKS.md`; skim the relevant parts of `decisions.md` and `CHANGELOG_AI.md`.
2. Run `git status`, `git branch --show-current` and `git log -5 --oneline`, and look at the real code you will touch.
3. Compare what the docs say with what the code does. If they differ, the code wins: fix the docs and tell Derek.

### While you work, update the docs when
- a feature is added or changed; a bug is found or fixed;
- architecture, data shape or Firestore rules change;
- a dependency is added, removed or upgraded;
- a technical decision is made;
- a task is finished, postponed or dropped;
- you discover a limitation or known issue.

### Before you stop (also when interrupted or unfinished)
1. `TASKS.md`: done, ongoing, pending, and a **NEXT STEPS** section with the exact next action for the next agent.
2. `CHANGELOG_AI.md`: a new entry with agent, date, branch, latest commit, files changed, checks run and their real results, errors and failed tests.
3. `PROJECT_CONTEXT.md`: only if stack, structure or features changed.
4. `decisions.md`: append, with the reason, if a significant decision was made.
5. Record unresolved bugs, failing tests and known limitations in `TASKS.md`.
6. Commit these doc updates in the same task commit or PR where it fits, or in a small docs PR. Do not push or merge beyond what rule 2 allows.

### Accuracy rules
- Never write that something is done unless it exists in the code. Never invent test results: write "not verified" when you did not run it.
- Never delete history (decisions, changelog entries). Append.
- Do not duplicate facts across files; link to the file that owns them.
- Describe what is implemented, not what is planned. Plans live only under "pending" in `TASKS.md`.
- Keep the existing file names and style.

### Handoff summary (give this to Derek and put it in the changelog entry)
What was done; what remains; files changed; what needs verification; the exact next action.
