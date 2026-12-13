# StudyFlow — Architectural & Design Decisions

## Approved Technology Stack
- **Frontend Framework**: React + Vite
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **State Management**: Zustand
- **Persistence**: Local Storage (IndexedDB/Supabase deferred to v2)

## Visual Identity & Design System
- **Aesthetic**: Minimal, modern, premium productivity software.
- **Background**: Warm off-white (`#F8F9FA` / `#FAF9F6`)
- **Primary**: Deep indigo (`#1E1B4B` / `#312E81`)
- **Secondary**: Soft lavender (`#DDD6FE` / `#C7D2FE`)
- **Accent**: Muted green (`#10B981` / `#059669`)
- **Typography**: Inter (Body, Headings, Numbers)
- **Layout Structure**: Collapsible sidebar navigation + spacious header + multi-column dashboard grid.

## Core Screens Required for V1
1. **Main Dashboard**: Welcome header, quick-add assignment modal/action, upcoming deadlines, progress stats, today's study schedule.
2. **Assignment Management**: List/board view, priority tags, deadline badges, status toggles, filter/search.
3. **Weekly Study Calendar**: Time grid, assignment markers, planned study sessions.
4. **Focus Timer**: Pomodoro workflow (25/5/15), session counter, progress ring.

## Decisions since v1 (added 2026-12-09)
- Backend is Firebase Auth + Firestore (not Supabase), hosted on Vercel; a Cloudflare Worker with R2 handles file uploads. Reason: free tiers, and students' data stays simple.
- Themes: five looks (Light, Paper, Dark, Dusk, Device) via CSS-variable colour channels and a single Settings page; every setting lives in exactly one place.
- Notes and assignments share one `WritingEditor`; notes save automatically (no Save or Cancel).
- Sharing: a note or a whole course is a static snapshot link the student can stop at any time; per share they choose what is included (including hiding grades). Firestore rules are deployed by hand before the merge.
- App Check is wired but not enforced until verified traffic is high; any AI feature (Kai) must be button-triggered, sign-in only, behind App Check, with a per-user daily cap and the key kept in the Worker.
- Agents: one PR per task, small, squash-merged when CI is green; the repo (`AGENTS.md`, `TASKS.md`, `CHANGELOG_AI.md`) is the handoff channel between Claude and Antigravity.
- Kai v1 scope (added 2026-12-13, `docs/KAI-DISCUSSION.md`): Build **Timetable import from one photo or PDF** first (cut chat box, essay help, references, and Kai on Today/Focus). Runs through the Cloudflare Worker (non-anonymous Google sign-in required, per-user daily cap + global daily cap + kill switch, no auto-retry on bad networks, privacy disclosure before first use, paid API tier in production so student files are never used for model training, and side-by-side card confirmation where nothing saves until the student clicks "Add").
- 2026-12-13, Kai v1: Gemini `gemini-3.5-flash-lite` through the existing Worker; 5 scans per student and 50 overall per day, reserved as R2 objects before the call; button hidden unless VITE_KAI_ENABLED=1; paid tier before real students.
