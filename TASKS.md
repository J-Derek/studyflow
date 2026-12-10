# TASKS.md: single list of active, pending and done work

Update this at every handoff (see `AGENTS.md`). Last updated: 2026-12-10 by Antigravity, `feat/relational-course-links`. Nothing here is verified beyond what each line says.

## HANDOFF FOR ANTIGRAVITY (2026-12-10, Claude, weekly tokens at limit)
Branch `feat/tasks-unified-study-hub`, NOTHING committed or pushed yet (39 edited + 13 new files in app/, your last run stopped at step 5/6 on quota).
Done by Claude (local, uncommitted): (a) `examCountdown.test.ts` added required `createdAt`; (b) `courseLinks.test.ts` now stubs localStorage (the code was fine, the test had no storage); (c) `wysiwygMarkdown.ts` also decodes `&bull;`/`&#8226;` to a bullet (pasted CV text). Verified: tsc 0 errors, vitest 594/594 pass, lint 0 errors. NOT verified: e2e, phone, rules.
Known limitation found by Claude (not fixed, pre-existing pattern): deleting an assignment (and a note) only clears device-local files and the cache; files already uploaded to R2 stay in the cloud and keep counting toward the user's quota. Needs a Worker delete-by-noteId call; separate PR.
NEXT STEPS (in order): 1) re-run tsc/test/lint to confirm; 2) review your own diff once; 3) `git add app/ TASKS.md CHANGELOG_AI.md` only (never .docx, scripts/, promo-video/, notes files) and commit; 4) add a CHANGELOG_AI.md entry; 5) push and open ONE PR, listing every item it contains and that it is untested on phone; 6) do NOT merge, send Derek the PR link for Claude to review. If CI fails in many unrelated places, split the PR rather than patching blindly.

## NEXT STEPS (for the next agent)
Merge `feat/relational-course-links` once CI is green, then Derek tests on phone & desktop and decides when to start Kai (AI) v2.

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
9. DONE #135: fluid full-width workspace layout + `Full width` Note toggle, 10/10 `NoteDialog` (sticky formatting toolbar, top `Files` pill, inline course pill, `popstate` Back), bounded/foldable `AssignmentDetail` notes, `Select all` / `Clear all` toggle + Timetable bulk select, `Grades` folded by default with header standing, `Physical`/`Online` classes + `Join` link (`firestore.rules` updated), removed redundant `Write the first note` CTA, shared page `← Back to StudyFlow` nav + `formatPercent` fix (`76.7%`).
10. IN REVIEW `feat/relational-course-links`: Timetable `<CoursePicker />`, clickable Deadlines & Classes inside `CourseDetail`, safe `renameCourse` cascade across assignments/sessions/notes + `Edit course` modal, `Also add to Timetable` for new `exam`/`test` deadlines, and Focus Timer course tracking (`focusCourses.ts` + `CourseDetail` study time).

## Waiting on Derek
- Turn on App Check **Enforce** for Cloud Firestore once Firebase shows mostly verified traffic (it was 14% right after launch).
- Test on his phone: themes, Settings, notes autosave, phone Timetable day list, course sharing, new account menu, phone 360 polish.

## Ideas, not started (only if Derek asks)
Kai (AI) v2 starting with "import timetable from photo or PDF" (needs sign-in required, App Check enforced, key in the Worker with per-user daily cap, billing alert, privacy update); billing alert; GitHub branch protection; lawyer review of legal pages; final domain; Android app as a Trusted Web Activity.

## Done recently
#118 course sharing, #119 account menu v2, #26 App Check (Enforce off), #120 phone week as day groups plus one semester card, #121 notes autosave, #122 360px phone polish, #123 logo as home link, #124 as above, #125 note attachments/editor/checklists, #126 shared AI memory files, #127 mandatory memory-maintenance rules, #128 overflow menus & long-press select, #129 comfy note reader, #130 smart course hub, #131 Option 2 brand logo & icons.
