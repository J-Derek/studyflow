# TASKS.md: single list of active, pending and done work

Update this at every handoff (see `AGENTS.md`). Last updated: 2026-12-09 by Antigravity, `feat/notes-editor-and-checklists` (PR #125). Nothing here is verified beyond what each line says.

## Next action
Derek: approve pushing the updated `feat/notes-editor-and-checklists` commit (with the `beforeinput` native listener fix, `notes-reader.spec.ts` selector fix, and shared-memory updates), then let CI re-run before Claude reviews and merges PR #125. After PR #125 merges, start PR 2 `feat/action-menus-and-long-press` from the new `main`.

## Active plan (UX and logic, written by Antigravity, reviewed by Claude)
One PR at a time, each branched from the new `main`:
1. DONE #124: stop a shared course link when its course is deleted; exact kept-item counts in the delete confirm; music icons on Focus timer.
2. IN REVIEW PR #125 `feat/notes-editor-and-checklists`: one "Attach file" control (merged `NotePdfs` into `NoteAttachments`), dropped split Preview & toolbar Word/PDF from Note Edit, added `- [ ]` checklists with View-mode tap-to-tick autosave + Word/PDF/shared-note support, and `beforeinput` + `keydown` Enter list continuation. Local `tsc`, `vitest`, and `oxlint` passed; pushed commit `127c4c2` hit 2 CI e2e failures (`notes-format` synthetic `beforeinput` and `notes-reader` file input `aria-label`), now fixed locally and awaiting push authorization.
3. TODO PR 2 `feat/action-menus-and-long-press`: reuse existing menus for a `⋮` overflow on Notes cards and Assignment rows, group Share and export on the note reader; long-press multi-select last, drop it if fiddly on a phone.
4. TODO PR 4 `feat/comfy-note-reader`: contents list, read time, Top button (skip fold-sections for now).
5. TODO PR 5 `feat/smart-course-hub`: only after PRs 1 to 3 have been used for a few days.
6. TODO PR 6 `feat/bespoke-brand-logo`: show Derek 3 options as pictures; he chooses.

## Waiting on Derek
- Turn on App Check **Enforce** for Cloud Firestore once Firebase shows mostly verified traffic (it was 14% right after launch).
- Test on his phone: themes, Settings, notes autosave, phone Timetable day list, course sharing, new account menu, phone 360 polish.

## Ideas, not started (only if Derek asks)
Kai (AI) v2 starting with "import timetable from photo or PDF" (needs sign-in required, App Check enforced, key in the Worker with per-user daily cap, billing alert, privacy update); billing alert; GitHub branch protection; lawyer review of legal pages; final domain; Android app as a Trusted Web Activity.

## Done recently
#118 course sharing, #119 account menu v2, #26 App Check (Enforce off), #120 phone week as day groups plus one semester card, #121 notes autosave, #122 360px phone polish, #123 logo as home link, #124 as above.
