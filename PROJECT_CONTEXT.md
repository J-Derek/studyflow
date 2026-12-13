# PROJECT_CONTEXT.md: what StudyFlow is and how it is built (as of 2026-12-09, `main` at 1912521)

Rules for agents are in `AGENTS.md`. Older docs `CONTEXT.md` and `decisions.md` describe the v1 plan (they mention Supabase and tables that were never built); trust this file and the code where they differ.

## Product
Calm, phone-first study planner for Kenyan university students. Owner: Derek. Features: assignments with checklists and repeat-weekly; timetable (Agenda, Week, Month; phone week is a list of days); notes (full-screen, autosave, file attachments, share by link); courses (hub page, grouped work, share a whole course); grades and GPA what-if; focus timer with soundscapes; command palette search; Swahili/English toggle; Settings page with five looks; guest and Google sign-in; backup export/import; legal pages and age gate; account deletion.

Study hub (PR #137): tasks carry files and several notes; exam countdown on Today; links and YouTube videos per course or note (device-only); PDF preview; desktop split study view.

Kai v1 (off by default): timetable import from a photo or PDF through the Worker; see `docs/KAI-SETUP.md`.

## Stack
- React 19, Vite, TypeScript, Tailwind 3.4 (colours are CSS-variable RGB channels; looks via `data-theme`), Zustand 5, lucide-react. Own router in `app/src/lib/route.ts`.
- Firebase: Auth (Google + anonymous) and Firestore, project `studyflow-app-8f038`. Rules in `firestore.rules`. App Check (reCAPTCHA Enterprise) wired in `app/src/lib/firebase.ts`, Enforce off.
- Hosting: Vercel (auto-deploy from `main`, root `app`). Second copy and upload API: Cloudflare Worker `studyflow.studyflowke.workers.dev` with R2 (`app/worker/`, `app/wrangler.jsonc`).
- Tests: Vitest next to sources; Playwright in `app/e2e` (emulators), `app/e2e-webkit`, `app/e2e-prod`; rules tests in `app/rules-tests`.

## Layout
- `app/src/pages/`: Dashboard (Today), Assignments, Calendar (Timetable), Courses, Notes, FocusTimer, Grades, Settings, SharedCourseView, SharedNotePage, LegalPage.
- `app/src/components/`: Header, Sidebar, MobileNav, AccountMenu, NoteDialog, WritingEditor, SemesterPrompt, ShareCourseDialog, ConfirmHost, TooltipHost, ThemePicker ...
- `app/src/store/studyFlowStore.ts`: one persisted Zustand store, synced to Firestore when signed in.
- `app/src/services/`: Firestore sync, mappers, shared notes/courses, account deletion.
- `app/src/utils/`: pure logic with tests (timetable, calendarView, courses, marks, repeat, miniMarkdown, themeTokens ...).
- `docs/`: ARCHITECTURE, DATABASE, SECURITY, SECURITY-CHECK, APP-CHECK, CLOUDFLARE, R2-UPLOADS, BACKEND-OPTIONS, THEMES-AND-PREFERENCES, CALENDAR-UX-RESEARCH, HANDOVER, LATER.

## Current state
See `TASKS.md`. About 124 PRs merged; 569 unit tests; about 430 e2e specs.
