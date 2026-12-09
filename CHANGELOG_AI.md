# CHANGELOG_AI.md: agent work log and handoffs (newest first)

Add an entry at every handoff. Record only what you verified.

## 2026-12-09, Claude (Claude Desktop): mandatory memory-maintenance rules
- Branch `docs/agents-memory-rules` from `main` 0c146b2. `AGENTS.md`: added Before you start, While you work, Before you stop, Accuracy rules and Handoff summary; clarified push and merge authority (agents push task branches and open PRs; only the agent Derek names merges, today Claude; Antigravity does not merge). `TASKS.md`: next-action heading renamed NEXT STEPS.
- Checks: docs only; no code changed, no tests run.
- Next: Antigravity starts PR 3 (see `TASKS.md`).

## 2026-12-09, Claude (Claude Desktop): shared memory set up
- Branch `docs/shared-ai-memory` from `main` 1912521. Added `AGENTS.md`, `CLAUDE.md` (imports AGENTS.md), `PROJECT_CONTEXT.md`, `TASKS.md`, this file; appended a dated section to `decisions.md`.
- Checks: docs only; no code changed, no tests run.
- Next: Antigravity starts PR 3 (see `TASKS.md`).

## 2026-12-08, Claude and Antigravity: day summary
- Merged: #118 course sharing (rules deployed by Derek first), #119 account menu v2, #26 App Check (Enforce off), #120, #121, #122, #123, #124.
- CI notes: #119 needed a phone-panel fix; #120 needed layout and accessible-name fixes; #122 needed an `aria-label` that contains its visible text. Known flaky specs retried once (see `AGENTS.md`).
- Antigravity (Gemini) took over feature PRs; Claude reviews and merges when CI is green.
