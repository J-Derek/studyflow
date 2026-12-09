# TASKS.md: single list of active, pending and done work

Update this at every handoff (see `AGENTS.md`). Last updated: 2026-12-09 by Antigravity, `main` `879b49c`. Nothing here is verified beyond what each line says.

## NEXT STEPS (for the next agent)
All 8 UX/logic/polish PRs (#124–#133) are merged into `main`. Next up: Derek tests on his phone (including WYSIWYG editor, foldable course sections, `+ Add class`, compact assignment cards, real PDF export, and GPA coverage), turns on App Check Enforce when verified traffic is ready, sets up Firestore backups / branch protection / billing alert, and decides when to start Kai (AI) v2.

## Active plan (UX and logic, written by Antigravity, reviewed by Claude)
One PR at a time, each branched from the new `main`:
1. DONE #124: stop a shared course link when its course is deleted; exact kept-item counts in the delete confirm; music icons on Focus timer.
2. DONE #125: one "Attach file" control (merged `NotePdfs` into `NoteAttachments`), dropped split Preview & toolbar Word/PDF from Note Edit, added `- [ ]` checklists with View-mode tap-to-tick autosave + Word/PDF/shared-note support, and `beforeinput` + `keydown` Enter list continuation.
3. DONE #128: added reusable `<ActionMenu />` (`⋮` overflow on Notes cards & Assignment rows, grouped `Export` holding Share/Word/PDF in `NoteDialog`) and `useLongPress` multi-select (cancels past 8px scroll, `select-none` on card chrome).
4. DONE #129: added `readTimeMinutes` + word/read-time header metadata, deterministic heading anchor IDs (`extractHeadings`), collapsible `Contents (N)` jump list for notes with 2+ headings, and floating `Top` button on scroll (`> 320px`).
5. DONE #130: added `courseSectionPlan` (`coursesView.ts` + tests) and collapsible `Section` in `Courses.tsx` (today's classes first + `Today` badge, Notes first when nothing due, empty sections collapsed).
6. DONE #131: Derek picked Option 2 (warm off-white tile `#FAF9F6`, three ascending indigo bars `#1E1B4B`, emerald accent dot `#059669`); updated `BrandMark.tsx`, `favicon.svg`, `icons.svg`, `favicon-32.png`, `favicon-48.png`, `favicon.ico`, `app/public/icons/*`, and `brand-and-copy.spec.ts`.
7. DONE #132: replaced `<textarea>` + split Preview in `WritingEditor.tsx` with a single-pane full-width Tiptap WYSIWYG editor (`wysiwygMarkdown.ts` bridge keeps `miniMarkdown` storage/exports/sharing unchanged).
8. DONE #133: real downloadable PDF export (`exportPdf.ts`), foldable `Section` on all Course sections including `Grades`, `+ Add class` inline form, `popstate` hardware Back on `CourseDetail`, compact Assignment cards, `GpaStrip` graded-unit coverage note, left-aligned `Settings`.

## Waiting on Derek
- Turn on App Check **Enforce** for Cloud Firestore once Firebase shows mostly verified traffic (it was 14% right after launch).
- Test on his phone: themes, Settings, notes autosave, phone Timetable day list, course sharing, new account menu, phone 360 polish.

## Ideas, not started (only if Derek asks)
Kai (AI) v2 starting with "import timetable from photo or PDF" (needs sign-in required, App Check enforced, key in the Worker with per-user daily cap, billing alert, privacy update); billing alert; GitHub branch protection; lawyer review of legal pages; final domain; Android app as a Trusted Web Activity.

## Done recently
#118 course sharing, #119 account menu v2, #26 App Check (Enforce off), #120 phone week as day groups plus one semester card, #121 notes autosave, #122 360px phone polish, #123 logo as home link, #124 as above, #125 note attachments/editor/checklists, #126 shared AI memory files, #127 mandatory memory-maintenance rules, #128 overflow menus & long-press select, #129 comfy note reader, #130 smart course hub, #131 Option 2 brand logo & icons, #132 single-pane Tiptap WYSIWYG editor, #133 foldable course sections + real PDF export + compact cards + GPA coverage.
