# TASKS.md: single list of active, pending and done work

Update this at every handoff (see `AGENTS.md`). Last updated: 2026-12-09 by Claude, `main` at 1912521. Nothing here is verified beyond what each line says.

## NEXT STEPS (for the next agent)
Antigravity: PR 3 `feat/notes-editor-and-checklists` from the latest `origin/main`, then wait for review and merge before PR 4 (plan: below).

## Active plan (UX and logic, written by Antigravity, reviewed by Claude)
One PR at a time, each branched from the new `main`:
1. DONE #124: stop a shared course link when its course is deleted; exact kept-item counts in the delete confirm; music icons on Focus timer.
2. TODO PR 3 `feat/notes-editor-and-checklists`: one "Attach file" control (merge device-only PDFs into the cloud attachments), drop the split Preview from note editing, `- [ ]` checklists with tap-to-tick in View mode, list continuation on Enter via `beforeinput`. Needs tests: tick saves through autosave; checklist shows in shared note and in Word/PDF export; `beforeinput` handler test.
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
#118 course sharing, #119 account menu v2, #26 App Check (Enforce off), #120 phone week as day groups plus one semester card, #121 notes autosave, #122 360px phone polish, #123 logo as home link, #124 as above, #126 shared AI memory files.
