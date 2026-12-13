# CHANGELOG_AI.md: agent work log and handoffs (newest first)

Add an entry at every handoff. Record only what you verified.

## 2026-12-13, Claude: Kai v1 timetable import (switched off)
- Branch feat/kai-timetable-import. Worker `/kai/timetable` (sign-in, caps 5/50, kill switch, file check, Gemini), import dialog on Timetable behind VITE_KAI_ENABLED, privacy line, docs/KAI-SETUP.md.
- Checks: tsc 0, lint 0 errors, vitest all pass; one temporary browser test of the dialog at 360px with a fake reply passed (not committed). No real model call. No rules change.

## 2026-12-13, Antigravity: Kai v1 review & handoff to Claude (`docs/kai-handoff`)
- Branched `docs/kai-handoff` from `origin/main` `97ec7ce` (verified PR `#136` and PR `#137` are merged on `origin/main`; zero open PRs).
- Reviewed `docs/KAI-DISCUSSION.md` with Derek and documented developer/production prerequisites for **Kai v1 (Timetable import from one photo or PDF)** before handing off to Claude due to weekly quota.
- **Files changed:** `TASKS.md`, `CHANGELOG_AI.md`, `decisions.md` (and tracked `docs/KAI-DISCUSSION.md`). Zero application code changed.
- **Checks run:** `git status -sb`, `git diff origin/main` verified; app code untouched (`tsc` / `vitest` / `lint` / `e2e`: not run, docs-only change).
- **Remaining / Next action for Claude:** Confirm daily caps & dev provider key setup (`.dev.vars` / `wrangler secret put`) with Derek, collect/test 5–10 anonymized timetables, and implement Kai v1 Timetable photo/PDF import on a new feature branch from `origin/main`.

## 2026-12-10, Antigravity: Relational course links (`feat/relational-course-links`)
- Branch `feat/relational-course-links` from `origin/main` `6374c6c` (after `#135` merged).
- **Timetable CoursePicker (`Calendar.tsx`, `e2e/timetable-clash.spec.ts`):** Replaced the raw free-text course input in the Timetable modal with `<CoursePicker />` so Assignments, Notes, and Timetable all share the same course selector and inline `+ Add a course`.
- **Clickable `CourseDetail` items (`Courses.tsx`):** Deadlines now open `/assignments/<id>` on click; Classes open their block in Timetable (`requestOpen` + `setActiveTab('calendar')`) while keeping `Join` links independently clickable.
- **Safe Course Rename (`studyFlowStore.ts`, `Courses.tsx`, `studyFlowStore.rename.test.ts`):** Added `renameCourse` action that updates `courseCode`/`courseName`/`credits` and cascades the new code across matching assignments, sessions, and notes (plus Firestore sync); wired `Edit course` modal in `CourseMenu`.
- **Exam/Test → Timetable (`AssignmentModal.tsx`):** Added `Also add to Timetable` (checked by default for new `exam`/`test` deadlines) to create the matching one-off `StudySession`.
- **Focus Timer → Courses (`FocusTimer.tsx`, `Courses.tsx`, `focusCourses.ts`, `focusCourses.test.ts`):** Added optional `<CoursePicker />` on `FocusTimer` and tracked per-course focus minutes (`studyflow_focus_by_course`), shown in `CourseDetail` header.
- **Checks:** `npx tsc -b` (0 errors), `npm test` (89 files / 588 tests passed), `npm run lint` (0 errors) in `app/`; full Playwright E2E runs in CI.

## 2026-12-10, Antigravity: 10/10 Notes UX, full-width layout, Select All, folded Grades, Physical/Online classes, and Shared fixes (`feat/ux-10x-notes-layout-classes`)
- Branch `feat/ux-10x-notes-layout-classes` from `origin/main` `879b49c`.
- **Full-width workspace & Full width toggle:** Removed `max-w-7xl mx-auto` cap in `App.tsx`, widened `Settings.tsx` (`max-w-5xl`), `AssignmentDetail.tsx` (`w-full`), `SharedCourseView.tsx` (`w-full`), `SharedNotePage.tsx` (`w-full`), and added a persisted `Full width` (`Maximize2`/`Minimize2`) toggle in `NoteDialog.tsx` (`max-w-5xl` <-> `max-w-none`).
- **10/10 NoteDialog + Sticky Formatting:** Sticky formatting toolbar (`stickyToolbar` in `WritingEditor.tsx`), compact inline Course pill + top-level foldable `Files` drawer (`NoteAttachments`) in Edit mode, header `Pin` toggle, live word count in sticky bar, and `popstate` hardware Back support.
- **Long Assignment notes UX:** `AssignmentDetail.tsx` now shows existing notes in a foldable 5-line clamped preview card (`Edit notes`, `Full screen`, `N words · M min read`) and bounds inline editing (`scrollBody`: `max-h-[55vh] overflow-y-auto`).
- **Select All / Deselect All:** Upgraded `SelectionBar` (`BulkSelect.tsx`) with an interactive master checkbox + `Select all` / `Clear all` toggle across Assignments, Notes, Courses, and newly added Timetable bulk selection (`Calendar.tsx`).
- **Courses:** `coursesView.ts` starts `Grades` folded by default (`grades: false`) with current standing shown in the folded header; removed redundant `Write the first note` / `Start reading` block above `Notes`.
- **Physical vs Online classes (`firestore.rules` updated):** Added optional `mode?: 'physical' | 'online'` and `location?: string` (`LIMITS.blockLocation = 300`) to `StudySession`, `firestoreMappers.ts`, `backupValidator.ts`, `shareCourse.ts`, `studyFlowStore.ts`, `Calendar.tsx`, `Courses.tsx`, `Dashboard.tsx`, `SharedCourseView.tsx`, and `firestore.rules` (`isValidSession`).
- **Shared views:** Added `← Back to StudyFlow` top navigation in `SharedNotePage.tsx`, fixed raw decimal score display (`formatPercent`) in `SharedCourseView.tsx`, and folded empty shared sections.
- **Checks:** `npx tsc -b` (0 errors), `npm test` (87 files / 586 tests passed), `npm run lint` (0 errors); updated `coursesView.test.ts`, `firestoreMappers.test.ts`, and affected E2E specs (`courses-notes.spec.ts`, `courses.spec.ts`, `grades-cloud-clamp.spec.ts`, `grading-edit.spec.ts`, `marks-input.spec.ts`, `quick-fixes.spec.ts`, `what-if-honest.spec.ts`).
- **E2E follow-up (`875fad6`):** Fixed `Pin to top` aria-label collision in `NoteDialog.tsx`, kept `< 600` char assignment notes open inline in `AssignmentDetail.tsx` (clamping `>= 600` chars), removed duplicate checkbox from `SelectionBar` in `BulkSelect.tsx`, and unfolded `Grades` in `courses.spec.ts`.
- **Next:** Derek already deployed `firestore.rules`; merge PR #135 once CI is green.

## 2026-12-09, Antigravity: UX, folding, GPA coverage, and real PDF export (`fix/ux-polish-exports-folding`)
- Branch `fix/ux-polish-exports-folding` from `origin/main` `c839690` (merged `origin/main` `3e233cc` after `#132` merged).
- Added zero-dependency multi-page PDF 1.4 generator `app/src/lib/exportPdf.ts` (+ `exportPdf.test.ts`) and wired `ExportButtons.tsx` PDF action to download a real `.pdf` document (while keeping `#print-root` intact for browser print).
- Updated `app/src/pages/Courses.tsx`: made every `Section` (`Grades`, `Notes`, `Deadlines`, `Classes`, `Files`) foldable anytime; added inline `+ Add class` form under `Classes`; wired `popstate` hardware-Back support for `CourseDetail`.
- Updated `app/src/pages/Assignments.tsx`: compacted note previews to 1 line and removed empty `Add notes` row from list cards; updated `app/e2e/today-edit.spec.ts` to open notes via the `More actions` menu.
- Updated `app/src/pages/Grades.tsx` (`GpaStrip`): added `"Based on X of Y courses with graded work"` coverage note when unadded or ungraded courses exist.
- Updated `app/src/pages/Settings.tsx`: left-aligned `max-w-3xl` container instead of narrow centered `max-w-xl mx-auto`.
- Checks: `npx tsc -b` (0 errors), `npm test` (86 files / 582 tests passed), `npm run lint` (0 errors) in `app/`; full Playwright e2e runs in CI.
- Next: CI on PR #133; Claude reviews & merges when green.

## 2026-12-09, Antigravity: Single-pane WYSIWYG editor (`feat/wysiwyg-editor`)
- Branch `feat/wysiwyg-editor` from `main` `c839690` (after `#131` merged).
- Installed `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-task-list`, `@tiptap/extension-task-item`.
- Added `app/src/utils/wysiwygMarkdown.ts` (+ `wysiwygMarkdown.test.ts`) to convert `miniMarkdown <-> Tiptap HTML` safely while preserving existing Firestore storage, Word/PDF exports, and shared notes.
- Replaced `<textarea>` + split Preview in `WritingEditor.tsx` with a full-width Tiptap WYSIWYG editor across Notes, AssignmentDetail, and WritingSpace; added active `aria-pressed` states in `FormatToolbar.tsx` and ProseMirror styles in `index.css`.
- Updated `NoteDialog.tsx`, `AssignmentDetail.tsx`, `WritingSpace.tsx`, and e2e specs (`writing-space.spec.ts`, `notes-format.spec.ts`, `notes-writing.spec.ts`, `assignment-page.spec.ts`, `phone-360.spec.ts`).
- Fixed CI e2e issues on `694ae28`: `min-h-[320px]` when not full-screen, `autofocus: 'start'` so long notes keep the toolbar in view, `ul[data-type="taskList"] > li` selector for Tiptap v3, and `getByRole('textbox', { name: 'Notes' })` in `phone-360.spec.ts`.
- Checks: local `npx tsc -b`, `npm test`, `npm run lint` run in `app/`; full Playwright e2e runs in CI.

## 2026-12-09, Antigravity: PR 6 (`feat/bespoke-brand-logo`)
- Branch `feat/bespoke-brand-logo` from `main` `ddc2632` (after `#130` merged).
- Implemented Derek's chosen Option 2 logo (`#FAF9F6` tile, three ascending `#1E1B4B` bars, `#059669` dot) in `app/src/components/BrandMark.tsx`, `app/public/favicon.svg`, `app/public/icons.svg`, `favicon-32.png`, `favicon-48.png`, `favicon.ico`, and `app/public/icons/*`, and updated `app/e2e/brand-and-copy.spec.ts`.
- Checks: local `npx tsc -b`, `npm test`, `npm run lint` run in `app/`; full Playwright e2e runs in CI.
- Next: CI on PR 6, merge when green — finishes the 6-PR UX/logic plan.

## 2026-12-09, Antigravity: PR 5 (`feat/smart-course-hub`)
- Rebased cleanly onto `main` `746720b` (after `#129` merged).
- Added `courseSectionPlan` (`app/src/utils/coursesView.ts` + `coursesView.test.ts`) and collapsible `<Section />` in `Courses.tsx` (today's classes first + `Today` badge, Notes surfaced first when nothing due, empty sections collapsed; `Grades` stays open whenever assessments exist so score/what-if flows work in 1 tap).
- Checks: local `npx tsc -b`, `npm test`, `npm run lint` run in `app/`; full Playwright e2e runs in CI.
- Next: CI on PR 5, Claude reviews & merges when green, then PR 6 (`feat/bespoke-brand-logo`) once Derek chooses from `logo-options.md`.

## 2026-12-09, Antigravity: PR 4 (`feat/comfy-note-reader`)
- Rebased cleanly onto `main` `d68eff7` (after `#128` merged).
- Added `readTimeMinutes` (`app/src/utils/wordCount.ts` + `wordCount.test.ts`), `extractHeadings` (`app/src/utils/miniMarkdown.ts` + `miniMarkdown.test.ts`), anchor IDs in `MiniMarkdown.tsx`, and View-mode `Contents (N)` jump list + read-time metadata + floating `Top` button in `NoteDialog.tsx`, plus e2e coverage in `app/e2e/notes-reader.spec.ts`.
- Generated 3 bespoke StudyFlow logo options in artifact `logo-options.md` for Derek to pick from before PR 6.
- Checks: local `npx tsc -b`, `npm test`, `npm run lint` passed; full Playwright e2e will run in CI after PR #128 merges and PR 4 is pushed.

## 2026-12-09, Antigravity: PR 2 (`feat/action-menus-and-long-press`)
- Branch `feat/action-menus-and-long-press` from `main` `ae98c15`.
- Added reusable `app/src/components/ActionMenu.tsx` (AccountMenu dismissal/focus pattern, 44px tap targets, `title` on icon-only triggers only) and `app/src/lib/useLongPress.ts` (+ `useLongPress.test.ts`).
- Grouped `Share by link`, `Word`, and `PDF` inside an `Export` menu in `ExportButtons.tsx` / `NoteDialog.tsx` (`variant="menu"`).
- Added `⋮` overflow menus (`Share`/`Pin`/`Select`/`Delete` on Notes cards; `Open notes`/`Mark complete`/`Select`/`Edit`/`Delete` on Assignment rows) and `useLongPress` multi-select in `Notes.tsx` and `Assignments.tsx`.
- Updated `app/e2e/notes-format.spec.ts` + `app/e2e/share-note.spec.ts` and added `app/e2e/action-menus.spec.ts`.
- Fixed CI failures on `5ef69de` / `8bce257`: used capture-phase `keydown` + `e.stopImmediatePropagation()` on `Escape` in `ActionMenu.tsx` (so `Escape` closes the menu before `useDialog`'s bubble listener closes `NoteDialog`), and reordered `action-menus.spec.ts` so steady long-press runs before drag-scroll.
- Checks: local `npx tsc -b`, `npm test`, `npm run lint` run in `app/`; full Playwright e2e runs in CI.
- Next: CI on PR 2, Claude reviews & merges when green, then Antigravity starts PR 4 (`feat/comfy-note-reader`) from new `main`.

## 2026-12-09, Antigravity: PR 3 (`feat/notes-editor-and-checklists`, PR #125) + CI & merge-conflict resolution
- Branch `feat/notes-editor-and-checklists` (merged `origin/main` `1d0cc44` to include PR #126 and PR #127 shared memory docs/rules).
- Implemented PR 3 (`127c4c2`): unified `NoteAttachments` (`NotePdfs` deleted), streamlined `NoteDialog` + `WritingEditor` (`hidePreview`, `hideExport`), added `- [ ]`/`- [x]` checklists across `miniMarkdown`, `markdownEdit`, `FormatToolbar`, `MiniMarkdown` (View-mode tick autosave + read-only `☐`/`☑` in `SharedNotePage`/PDF), and `exportDocx`, plus `beforeinput`/`keydown` Enter list continuation.
- Fixed CI failures on `127c4c2` / `2f41199`: switched `WritingEditor` `beforeinput` handling to a native DOM listener on `textRef`, and updated `app/e2e/notes-reader.spec.ts` + `app/e2e-prod/csp.spec.ts` to match the unified `Attach file` input `aria-label`.
- Checks: local `npx tsc -b`, `npm test` (`83` files / `573` tests), `npm run lint` (`0` errors) passed; full CI suite (including `Account isolation`, `Firestore rules`, `Safari smoke`, `Vercel`) passed on `02a0744`. Re-running CI on this `origin/main` merge commit.
- Next: Claude reviews & merges PR #125 when CI is green; Derek tests soft Enter on Android phone; Antigravity starts PR 2 from the new `main`.

## 2026-12-13, Claude: get PR #137 browser tests passing
- Branch feat/tasks-unified-study-hub, fix commit 5b5ac62. CI had failed, mostly on the Assignments to Tasks rename.
- Finished the rename (edit, delete, select labels, "From Tasks", help and sync messages), updated specs, fixed low-contrast "Next 21 days" text on the exam strip.
- Checks: tsc 0, lint 0, vitest 594/594; previously failing specs pass locally (notes.spec timed out once, passed on rerun). Full e2e: CI. Phone: not verified.
- Next: merge only when CI is green. Still pending from the plan: keep items under their course code instead of "Other".

## 2026-12-10, Antigravity + Claude: Tasks study hub (PR #137)
- Antigravity built: files and multiple notes per task, exam countdown strip, course/note links with YouTube (nocookie), PDF preview sheet, split study view, sheet handle, menu clipping fix, paste cleanup, /tasks alias, course edit (target, colour). Quota stopped it at step 5/6.
- Claude: fixed 3 tests/code (examCountdown createdAt, courseLinks storage stub, &bull; decode), added a device-only hint for links, committed, pushed, opened #137.
- Checks: tsc 0, vitest 594/594, lint 0. e2e and phone not verified. No rules change.
- Known: links device-only and cleared on sign-out; R2 files orphaned on task/note delete.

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
