# TASKS.md: single list of active, pending and done work

Update this at every handoff (see `AGENTS.md`). Last updated: 2026-12-13 by Antigravity, `docs/kai-handoff` (branched from `origin/main` `97ec7ce`). Nothing here is verified beyond what each line says.

## HANDOFF FOR CLAUDE (2026-12-13, Antigravity)
- **Repo state verified:** PR `#136` (`77e3c1e`) and PR `#137` (`97ec7ce`, Tasks study hub) are both **MERGED** on `origin/main`. Zero open PRs; zero app code modified in this session.
- **What happened in this session:** Reviewed `docs/KAI-DISCUSSION.md` with Derek and outlined the developer/production requirements before starting Kai v1 (**Timetable import from one photo or PDF**). Switching back to Claude due to weekly quota.
- **Architectural & security notes agreed/flagged during review for Kai v1:**
  1. **Reuse existing Cloudflare Worker (`app/worker/index.ts`, `app/wrangler.jsonc`, `VITE_FILES_API_URL`):** Add `/kai/*` to `run_worker_first` in `wrangler.jsonc` so the browser talks only to the StudyFlow Worker and the model API key (`GEMINI_API_KEY` or chosen provider secret) stays strictly server-side (`app/.dev.vars` locally, `wrangler secret put` in prod).
  2. **Require non-anonymous Google sign-in on the Worker:** Reuse `verifyIdToken` in `app/worker/index.ts` (reject anonymous guests so unverified guest sessions cannot drain paid API quota while App Check Enforce is still off).
  3. **Server-side caps + kill switch:** Enforce per-user daily cap + global daily cap + a `KAI_DISABLED` kill-switch env var on the Worker (can store lightweight daily counters in the existing `FILES` R2 bucket under a reserved `_system/kai-usage/YYYY-MM-DD` key or Workers KV, avoiding new paid bindings).
  4. **Master timetable token guard:** University master PDFs can span 10–20+ pages across departments; add a page-range / unit-code filter or client-side image shrink + size cap before calling the vision model, and never auto-retry failed requests (prevents double-billing on flaky mobile data).
  5. **Dev vs Prod keys:** Google AI Studio Free Tier key is fine for dev testing **only with anonymized sample timetables** (free tier permits training); swap to a **paid** key (no training on student data) + Google Cloud monthly budget alert before real students use it.
- **Still waiting on from Derek (can provide while Claude builds):**
  - Dev API key placed by Derek in `app/.dev.vars` (never pasted in chat) and `wrangler secret put` before Worker deploy.
  - Default per-user daily cap, global daily cap, and max monthly budget ceiling (`docs/KAI-DISCUSSION.md` Q2).
  - 5–10 anonymized Kenyan university timetables (personal screenshots + multi-unit master PDFs) to benchmark real token counts and extraction accuracy (`docs/KAI-DISCUSSION.md` Q3).
  - Phone check of live `main` (`#137` features: tap-to-edit on notes, Android PDF preview iframe, `<SheetHandle />` scroll behaviour, `Tasks` rename).
  - Known follow-ups from `#137` (separate PRs if Derek wants them): Firestore sync + rules for `courseLinks.ts` and `taskNotes.ts` (currently device-only and cleared on sign-out); Worker delete-by-`noteId` when a note/task/course is deleted.

## Kai v1 (2026-12-13, Claude)
Built on `feat/kai-timetable-import`, switched off until `docs/KAI-SETUP.md` is done. Not verified: a real model reply, real timetables, a real phone, a deployed Worker.
Waiting on Derek: Gemini key, monthly budget, 5-10 anonymised timetables. Known: `src/legal/privacy.md` still says attached PDFs are never uploaded, which is wrong for signed-in students (older than Kai).

## NEXT STEPS (for Claude)
1. Confirm with Derek his preferred starting daily caps (e.g. 5 scans/student/day, 100 global/day) and provider (`Gemini` via `GEMINI_API_KEY` in `.dev.vars` for dev, or `Claude Haiku`) if not yet specified.
2. Branch from `origin/main` (`97ec7ce`) to build **Kai v1: Timetable import from one photo or PDF** per `docs/KAI-DISCUSSION.md` (Worker endpoint with auth + caps + kill switch + file-byte check; client privacy notice before first use, image shrink, side-by-side review cards with clash detection and blank unsure fields, nothing saved until "Add").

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
10. DONE #136: Timetable `<CoursePicker />`, clickable Deadlines & Classes inside `CourseDetail`, safe `renameCourse` cascade across assignments/sessions/notes + `Edit course` modal, `Also add to Timetable` for new `exam`/`test` deadlines, and Focus Timer course tracking (`focusCourses.ts` + `CourseDetail` study time).
11. DONE #137: Tasks study hub (`Tasks` UI rename keeping `/assignments` & `/tasks` routes, task files & linked notes, 21-day `ExamCountdownStrip`, `ResourceLinks` & privacy-enhanced YouTube embeds, in-app `PdfPreviewModal`, desktop `SplitStudyPane`, `<SheetHandle />`, portaled `ActionMenu`, `&nbsp;` paste healing, `Recall Q&A` toggles, full course/class editing, and unlisted-courses dismiss).

## Waiting on Derek
- Turn on App Check **Enforce** for Cloud Firestore once Firebase shows mostly verified traffic (it was 14% right after launch).
- Test on his phone: themes, Settings, notes autosave, phone Timetable day list, course sharing, new account menu, phone 360 polish.

## Ideas, not started (only if Derek asks)
Kai (AI) v2 starting with "import timetable from photo or PDF" (needs sign-in required, App Check enforced, key in the Worker with per-user daily cap, billing alert, privacy update); billing alert; GitHub branch protection; lawyer review of legal pages; final domain; Android app as a Trusted Web Activity.

## Done recently
#118 course sharing, #119 account menu v2, #26 App Check (Enforce off), #120 phone week as day groups plus one semester card, #121 notes autosave, #122 360px phone polish, #123 logo as home link, #124 as above, #125 note attachments/editor/checklists, #126 shared AI memory files, #127 mandatory memory-maintenance rules, #128 overflow menus & long-press select, #129 comfy note reader, #130 smart course hub, #131 Option 2 brand logo & icons.
