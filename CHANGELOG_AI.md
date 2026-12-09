# CHANGELOG_AI.md: agent work log and handoffs (newest first)

Add an entry at every handoff. Record only what you verified.

## 2026-12-09, Antigravity: PR 3 (`feat/notes-editor-and-checklists`, PR #125) + CI fixes
- Branch `feat/notes-editor-and-checklists` (merged `origin/main` `0c146b2` so PR #126 shared memory docs are included).
- Implemented PR 3 (`127c4c2`): unified `NoteAttachments` (`NotePdfs` deleted), streamlined `NoteDialog` + `WritingEditor` (`hidePreview`, `hideExport`), added `- [ ]`/`- [x]` checklists across `miniMarkdown`, `markdownEdit`, `FormatToolbar`, `MiniMarkdown` (View-mode tick autosave + read-only `☐`/`☑` in `SharedNotePage`/PDF), and `exportDocx`, plus `beforeinput`/`keydown` Enter list continuation.
- Diagnosed CI failures on `127c4c2`: switched `WritingEditor` `beforeinput` handling to a native DOM listener on `textRef` (React synthetic `onBeforeInput` did not catch dispatched `InputEvent('beforeinput')`), and updated `app/e2e/notes-reader.spec.ts` + `app/e2e-prod/csp.spec.ts` to match the unified `Attach file` input `aria-label` (`run 48264897358` already passed `notes-format`, `notes-reader`, and `account-isolation`).
- Checks: local `npx tsc -b`, `npm test`, `npm run lint` run in `app/`; full Playwright e2e not run locally (runs in CI after push).
- Next: get Derek's ok to push to `origin/feat/notes-editor-and-checklists`, let CI run, test soft Enter on Android phone, then PR 2 after #125 merges.

## 2026-12-09, Claude (Claude Desktop): shared memory set up
- Branch `docs/shared-ai-memory` from `main` 1912521. Added `AGENTS.md`, `CLAUDE.md` (imports AGENTS.md), `PROJECT_CONTEXT.md`, `TASKS.md`, this file; appended a dated section to `decisions.md`.
- Checks: docs only; no code changed, no tests run.
- Next: Antigravity starts PR 3 (see `TASKS.md`).

## 2026-12-08, Claude and Antigravity: day summary
- Merged: #118 course sharing (rules deployed by Derek first), #119 account menu v2, #26 App Check (Enforce off), #120, #121, #122, #123, #124.
- CI notes: #119 needed a phone-panel fix; #120 needed layout and accessible-name fixes; #122 needed an `aria-label` that contains its visible text. Known flaky specs retried once (see `AGENTS.md`).
- Antigravity (Gemini) took over feature PRs; Claude reviews and merges when CI is green.
