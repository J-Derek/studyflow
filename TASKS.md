# TASKS.md: single list of active, pending and done work

Update this at every handoff (see `AGENTS.md`). Last updated: 2026-12-09 by Antigravity, `feat/smart-course-hub`. Nothing here is verified beyond what each line says.

## NEXT STEPS (for the next agent)
Claude: review and squash-merge PR 5 (`feat/smart-course-hub`) once CI is green. Then Antigravity: build PR 6 `feat/bespoke-brand-logo` once Derek picks from the 3 options in artifact `logo-options.md`.

## Active plan (UX and logic, written by Antigravity, reviewed by Claude)
One PR at a time, each branched from the new `main`:
1. DONE #124: stop a shared course link when its course is deleted; exact kept-item counts in the delete confirm; music icons on Focus timer.
2. DONE #125: one "Attach file" control (merged `NotePdfs` into `NoteAttachments`), dropped split Preview & toolbar Word/PDF from Note Edit, added `- [ ]` checklists with View-mode tap-to-tick autosave + Word/PDF/shared-note support, and `beforeinput` + `keydown` Enter list continuation.
3. DONE #128: added reusable `<ActionMenu />` (`⋮` overflow on Notes cards & Assignment rows, grouped `Export` holding Share/Word/PDF in `NoteDialog`) and `useLongPress` multi-select (cancels past 8px scroll, `select-none` on card chrome).
4. DONE #129: added `readTimeMinutes` + word/read-time header metadata, deterministic heading anchor IDs (`extractHeadings`), collapsible `Contents (N)` jump list for notes with 2+ headings, and floating `Top` button on scroll (`> 320px`).
5. IN REVIEW PR 5 `feat/smart-course-hub`: added `courseSectionPlan` (`coursesView.ts` + tests) and collapsible `Section` in `Courses.tsx` (today's classes first + `Today` badge, Notes first when nothing due, empty/unused Deadlines/Grades/Classes tucked closed).
6. TODO PR 6 `feat/bespoke-brand-logo`: show Derek 3 options as pictures; he chooses.

## Waiting on Derek
- Turn on App Check **Enforce** for Cloud Firestore once Firebase shows mostly verified traffic (it was 14% right after launch).
- Test on his phone: themes, Settings, notes autosave, phone Timetable day list, course sharing, new account menu, phone 360 polish.

## Ideas, not started (only if Derek asks)
Kai (AI) v2 starting with "import timetable from photo or PDF" (needs sign-in required, App Check enforced, key in the Worker with per-user daily cap, billing alert, privacy update); billing alert; GitHub branch protection; lawyer review of legal pages; final domain; Android app as a Trusted Web Activity.

## Done recently
#118 course sharing, #119 account menu v2, #26 App Check (Enforce off), #120 phone week as day groups plus one semester card, #121 notes autosave, #122 360px phone polish, #123 logo as home link, #124 as above, #125 note attachments/editor/checklists, #126 shared AI memory files, #127 mandatory memory-maintenance rules, #128 overflow menus & long-press select, #129 comfy note reader.
