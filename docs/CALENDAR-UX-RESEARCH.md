# Timetable and calendar: UX research and recommendation

Status: research document, no app code changed. Drafted 5 Dec 2026 against origin/main 3cce440.
Scope: the Timetable tab (`app/src/pages/Calendar.tsx`) and the parts it uses: `MonthGrid.tsx`, `DaySheet.tsx`, `Legend.tsx`, `MonthSummaryBar.tsx`, `SemesterPrompt.tsx`, `BusyWeekNotice.tsx`, and the Google Calendar card (#91).

## 1. Summary

- The Timetable does too many jobs on one screen: weekly classes, one-off exams and deadlines, holidays, semester dates, a due-soon notice, a colour key, a Google card, an export menu, two view modes, and four separate "add" paths. A first-time student has no clear next step.
- Recommendation: two default views, not two of everything. Phone opens on Agenda (today and the next 13 days as a list). Desktop opens on Week (seven columns). Month stays as a read-only overview, one tap away, with no chips on phones.
- Every element not needed to read the next task moves behind one tap. The key and the Google card are never on the grid path.
- One place to add, one place to export, one "today" style, and every tap on a day or block has a single named result (section 5.3).
- Implementation is split into six small PRs (section 7). Each can ship without the others.

## 2. Inventory of the current screen (from the code, 5 Dec 2026)

### 2.1 Views

| Name in the UI | Where | What it shows |
|---|---|---|
| Week | Toolbar view switch (`aria-label="Calendar view"`), saved per device | Desktop: seven columns (Mon to Sun). Phone: a seven-button day strip above one day's column. |
| Month | Same switch | A month grid. Each cell shows the date, a dot per class type and deadline kind with its count, a holiday mark, and (desktop only) up to a few deadline titles. |
| Day sheet | Opens when a month cell is tapped | A dialog with the day's deadlines, its classes, "Add a deadline for this day" and "Add a class on this weekday". Holiday name at the top. |
| Agenda | Does not exist | Phone users see a seven-button strip plus one day. There is no list of upcoming items. |

### 2.2 Every control, and what a click or tap does now

| Control | Shown where | Result now |
|---|---|---|
| Export to calendar | Toolbar (text on desktop, icon on phone) | Downloads an .ics file of all classes and open deadlines. |
| Calendar export options | Disclosure in the header | Panel with checkboxes (Deadlines, Classes), the StudyFlow calendar name, and how-to text. |
| Week / Month switch | Toolbar | Switches view, saved on this device. |
| Previous / next month | Toolbar, Month view only | Steps one month. |
| Previous / next week; "Return to current week" (icon) | Toolbar, Week view only | Steps one week; the icon returns to this week. |
| Add block | Toolbar; "+ Add block" in each day column; empty-state button | Opens the block form. The day-column version pre-fills that weekday and date. |
| Notice (Busy week and Due soon) | Above the grid | One line; expands to the due-soon list. |
| Semester card | Above the grid, until dates are set or it is hidden for the week | "Set semester dates" button; "Hide for this week". |
| Semester line | Above the grid, once dates exist | "Semester: from ... to ..." with "Change". |
| Google card | Above the grid, until "Not now" is tapped | "Choose what to add" (opens export options) or "Not now". |
| Colour key ("Key") | Above the grid, folded by default | Expands the class-type and deadline-kind key. |
| Month summary line and "Download this month" | Under the month grid | Text summary of the month; downloads an .ics file for that month. |
| Day strip (phone) | Above the day column | Picks the day shown. |
| Block (tap) | Week view | Opens the edit form. A weekly block says it is removed "from every week". |
| Block delete (x, hover on desktop) | Week view | Confirmation dialog, then delete. |
| Deadline (tap) | Week view and Day sheet | Opens the assignment dialog. |
| Month cell (tap) | Month view | Opens the Day sheet. |
| Due-soon item | Inside the notice | Not tappable. |

### 2.3 What a first-time student sees

- The page opens in Week (the default when nothing is saved).
- With no classes: a dashed "Your weekly class schedule is empty" card and an "Add a block" button, then the semester card (both above the grid), then the Google card once a deadline or class exists. Everything sits above the calendar.
- With classes and dates unset: the semester card, a notice if relevant, the key (folded), then the grid. The grid starts at about 399px on a 1280x800 screen and about 522px on a 360x640 screen (measured on 30 Nov after #72; unset state).
- Four ways to add something: "Add block" (toolbar), "+ Add block" (in a column), "Add a block" (empty state), and "Add a class on this weekday" or "Add a deadline for this day" (Day sheet). Plus "Add assignment" elsewhere in the app. Nothing says which to use for an exam.
- Four ways to export: "Export to calendar", "Calendar export options", "Download this month", and the Google card's "Choose what to add".

### 2.4 Confusing or redundant (marked)

1. Two kinds of item in one list, no label. A weekly class repeats; a one-off exam or review has one date; a deadline has one date (assignment list); a public holiday is a date. Only the block form says "Repeats every week" vs "happens once".
2. Four add paths with overlapping names (section 2.3). Redundant.
3. Four export paths (section 2.3). Redundant; the Google card is a fifth prompt to the same feature.
4. Two meanings for a tap. Tapping a month cell opens a sheet; tapping a week block opens the editor; tapping a week deadline opens the deadline dialog. Nothing says which will happen.
5. The top stack is long before the first row: header, export disclosure, toolbar, semester card or line, notice, Google card, key. This is the "too much info" feeling. Measured unset top: 399px desktop, 522px phone.
6. The Google card sits above the grid and returns until "Not now". It is a prompt about a download, not a task.
7. The key is folded, but is still a bordered box on every view. Only useful in Month view and while learning colours.
8. Three "today" signals: the notice turns red at the edge when something is due today; the grid marks today with a blue column tint and a "Today" badge; the Month cell uses a blue ring and filled circle.
9. Week label fallback: `weekRangeLabel` returns the hard-coded text "Week 10" if fewer than seven days are present. Unreachable today, but a trap for a future edit.
10. The icon-only "Return to current week" is unclear. "Today" as a text button does the same job.
11. Phone shows a day, desktop shows a week, Month is the same on both. The phone has no list of what is coming, so the first screen answers "what is today" but not "what is next".

## 3. Sources

### 3.1 Read in full (16)

| # | Source | URL | What I took from it |
|---|---|---|---|
| 1 | Google Calendar help: view your day, week or month (desktop) | https://support.google.com/calendar/answer/37189 | Views are picked in one place; the chosen view becomes the default until changed. |
| 2 | Google Calendar help: view your day, week or month (Android) | https://support.google.com/calendar/answer/6110849 | On a phone the app opens on a list of upcoming events; the view menu offers Schedule and Month; a tap on the month name opens a date picker. |
| 3 | WAI-ARIA APG: date picker dialog example | https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog.html | Enter or Space opens; Escape closes and returns focus to the trigger; arrow keys move by day and week; Page Up/Down by month; one day in the tab order. |
| 4 | WAI-ARIA APG: grid pattern | https://www.w3.org/WAI/ARIA/apg/patterns/grid/ | Arrow keys move one cell; Home/End to row edges; one focusable entry point. Written for data grids; a week view is closer to a set of lists (section 5.6). |
| 5 | NN/g: Progressive Disclosure (Nielsen, 2006) | https://www.nngroup.com/articles/progressive-disclosure/ | Show the few most-used options first; put the rest behind one clear control; at most two levels. |
| 6 | NN/g: 10 Usability Heuristics (Nielsen, 1994, reviewed 2024) | https://www.nngroup.com/articles/ten-usability-heuristics/ | Visibility of status; recognition over recall; error prevention with defaults and confirmation; minimalist design. |
| 7 | NN/g: Information Scent (Budiu, 2020) | https://www.nngroup.com/articles/information-scent/ | Vague labels such as "More" give users no reason to tap. Use specific labels that say what happens. |
| 8 | WCAG 2.2 Understanding SC 2.5.8 Target Size (Minimum) | https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html | Level AA: at least 24 by 24 CSS px, or the spacing rule. |
| 9 | WCAG 2.2 Understanding SC 2.5.5 Target Size (Enhanced) | https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html | Level AAA: at least 44 by 44 CSS px. The app already uses 44px. |
| 10 | Laws of UX: Hick's Law | https://lawsofux.com/hicks-law/ | Decision time grows with the number of choices; highlight the recommended option. Secondary source. |
| 11 | Laws of UX: Miller's Law | https://lawsofux.com/millers-law/ | Chunk content into small groups. Secondary source. |
| 12 | FullCalendar v7 docs: dayMaxEvents | https://fullcalendar.io/docs/dayMaxEvents | Cap events per day; the rest go into a popover; the "+more" link is not counted. |
| 13 | FullCalendar v7 docs: moreLinkClick | https://fullcalendar.io/docs/moreLinkClick | Default: a popover listing that day. Options: switch to the day or week view, or a callback. |
| 14 | FullCalendar v7 docs: dayMaxEventRows | https://fullcalendar.io/docs/dayMaxEventRows | Row-based cap; default shows everything. Same popover behaviour. |
| 15 | Smashing Magazine: Redesigning a calendar experience for Android (2015) | https://www.smashingmagazine.com/2015/07/redesigning-a-calendar-experience-for-android/ | Skimmed. Main point: a phone calendar's difficulty is information density. No specific fix for crowded days. |
| 16 | Ubuntu blog: Solving multiple calendar views (2013) | https://ubuntu.com/blog/solving-multiple-calendar-views | Skimmed. Gesture-first view switching; the author calls it a work in progress. Weak evidence. |

### 3.2 Seen in search results only (not opened)

- Todoist help, "Use the calendar layout in Todoist": https://todoist.com/help/articles/use-the-calendar-layout-in-todoist-lPHRQTu0o. Snippet: calendar layout is a Pro feature; Week on phones; Week or Month on desktop.
- Canvas community guides: https://community.canvaslms.com/docs/DOC-1292. Snippet: Week, Month and Agenda views; Month is the default.
- My Study Life help, rotating schedules: https://care.mystudylife.com/en/articles/9502625-how-to-set-up-a-rotating-schedule-in-mystudylife. Snippet covers schedule type settings only.
- Sunsama help, daily planning: https://help.sunsama.com/docs/daily-planning. Snippet: calendar meetings imported; short guided planning flow.

### 3.3 Tried and not read

- Apple Human Interface Guidelines: sheets, segmented controls, tab views (developer.apple.com). Fetch returned titles only; content is rendered by JavaScript.
- Material Design: date pickers (m2 and m3), bottom sheets, navigation bar. Fetch returned titles only.
- NN/g: mobile tabs. HTTP 404.
- SAP Fiori for Android: calendar usage. HTTP 403.

Not researched at all: Apple Calendar, Outlook, Notion Calendar, Fantastical, Structured, Timepage, Google Classroom, and engineering write-ups from Notion, Linear or Cron. The brief asked for these; they are the next research task if the recommendation is accepted.

## 4. Principles that hold across the sources

1. One default per screen size. Google's help (source 1) remembers the chosen view; source 2 shows a list-first phone app. A phone needs "what is next" more than seven narrow columns.
2. Show the next few things; put the rest behind one tap. Progressive disclosure (source 5), at most two levels.
3. Overflow needs a predictable tap. A "+more" control must lead somewhere the user expects (source 13). Vague labels fail (source 7).
4. Fewer choices on screen. Hick's law (source 10) and minimalist design (source 6): one add button, one export, one default view.
5. Recognition over recall. Each control says what it does. Source 6.
6. 44px is the safe target size. WCAG AAA (source 9) asks for 44px; AA (source 8) asks for 24px. The app's 44px buttons already meet the stricter rule.
7. Grid semantics only where it is a grid. The APG date-picker dialog (source 3) uses a grid with one tab stop. A week with blocks and deadlines is better as a list of days (section 5.6).

## 5. Recommendation

### 5.1 Views

| View | Default on | What it is for | Keep? |
|---|---|---|---|
| Agenda (new) | Phone | "What is next": today, then the next 13 days as a list. Each day heading shows its public holiday. Classes and deadlines listed by time. | Yes, new |
| Week | Desktop | Seeing the shape of a week at a glance, with classes and deadlines in the same column. | Yes |
| Month | Neither (one tap) | Orientation: busy weeks, holidays, the semester end. Read-only. Tapping a day opens its day sheet. | Yes, simplified |
| Day sheet | Tap on a month day | Quick add or edit for one day. | Yes, reduced |

Why Agenda also on desktop as a switch option: it is the list fallback source 2 describes for phones, and a list is the easiest form for screen-reader users. Desktop switch: Week, Agenda, Month.

Phone: the seven-button day strip goes away. Agenda replaces it.

### 5.2 Shown by default, and behind a tap

| Element | Default | Behind a tap |
|---|---|---|
| Today and the next 13 days (Agenda), or this week (Week) | Shown | |
| Classes and deadlines on each day | Shown, up to 3 per day, then "+N more" | Full day in the day sheet |
| Public holidays | One-line note in that day's heading | Holiday name in the heading |
| Due soon | One line: next item and "+N more" | Full list |
| Busy week | Inside the same one line when it applies | Details in the due list |
| Semester dates | Card while unset (Derek asked for this); one quiet line after | "Change" opens the dialog |
| Colour key | Hidden | "Key" toggle |
| Google Calendar card | Once, after the first deadline or class exists; "Not now" hides it for good | Export menu |
| Export | One toolbar button opening a menu: "Download all (.ics)" and "Download this month (.ics)" | Options: Deadlines, Classes, calendar name |
| Add | One "Add" in the toolbar; "+ Add" inside a Week day | Type, date and time in the form |

### 5.3 Tap and click results

| Control or element | Result | Why |
|---|---|---|
| Agenda day heading | Opens the day sheet for that date | One place for a day's details (sources 5, 13) |
| Agenda item (class) | Opens the block editor | Same as now |
| Agenda item (deadline) | Opens the deadline dialog | Same as now |
| Month day cell | Opens the day sheet | Keeps today's behaviour; the Month view stays read-only |
| Day sheet "Open this week" (new) | Switches to Week on that week | A way from a day to its week (source 13) |
| Week block | Opens the block editor | Unchanged |
| Week deadline | Opens the deadline dialog | Unchanged |
| "+N more" | Opens the day sheet | Predictable overflow (source 13) |
| Notice line | Expands the due list in place | Progressive disclosure (source 5) |
| Key | Expands the key in place | Same |
| Google card "Not now" | Hides the card permanently | Never in the way twice (source 6) |
| Export | Opens the export menu | One entry point |
| Today | Returns to today (text button) | Replaces the icon-only control (source 7) |
| Add | Opens the add form; the type is chosen in the form | One entry point replaces four labels |

### 5.4 Deadlines, classes and holidays

- Classes: weekly, shown on the days they meet, inside the semester when dates are set. Blocks say "Repeats every week".
- Exams and reviews: one date. They appear on that date with a "once" label. They already exist as one-offs (#58).
- Deadlines (assignments): one date, shown in the same list with a square marker; classes use round markers, so they are not confused.
- Holidays: a note in the day heading, never a list item. Otherwise a holiday looks like a class.

### 5.5 Key and the Google card

- Key: folded by default on every view. Shown open once for a new student (the current rule), then folded. Sits under the toolbar, not above the grid.
- Google card: shown once, when the first deadline or class exists. "Choose what to add" opens the export menu; "Not now" hides it for good. It never reappears on the Timetable.

### 5.6 Empty state for a new student

One card in place of the grid:
- Title: "Start with your classes"
- Two buttons: "Add a class" and "Add a deadline"
- One line: "Set your semester dates when you are ready. Until then, classes show every week."

The semester card stays above the grid while dates are unset (Derek's request). Its "Hide for this week" stays.

### 5.7 Remove

1. Three of the four add paths (keep the toolbar Add, "+ Add" inside a Week day, and the Day sheet adds).
2. Two of the four export paths: the header disclosure and the Google card's second route. Keep one toolbar Export menu, plus the month download in the Month view.
3. The always-visible key box on desktop (replaced by the Key toggle).
4. The icon-only "Return to current week" (replaced by "Today").
5. The red edge on the notice (the one clear "today" mark stays on the grid).
6. The "Week 10" fallback in `weekRangeLabel`. Use the real range or nothing.
7. The phone seven-button day strip (replaced by Agenda).

### 5.8 Wireframes

Phone, 360x640, Agenda (recommended default):

```
+------------------------------------+
| Timetable                 [Export] |
| [<]   Sat 5 Dec    [Today]  [>]    |
| Mon Tue Wed Thu Fri Sat Sun        |
|  .   .   .   .   .   o   .         |
+------------------------------------+
| Due soon: Lab write-up  +2 more  v |
+------------------------------------+
| Today, Sat 5 Dec                   |
|   10:00-11:00  Data Structures     |
|                 Lecture            |
| Tomorrow, Sun 6 Dec                |
|   Public holiday                   |
| Mon 7 Dec   Algorithms final  Exam |
|   09:00-12:00                      |
+------------------------------------+
| [Agenda] [Week] [Month]    [+Add]  |
+------------------------------------+
```

Desktop, 1280x800, Week (recommended default):

```
Timetable                                 [Export] [Week|Agenda|Month] [+ Add]
[<]  30 Nov - 6 Dec  [Today]  [>]
Semester: 1 Sep to 15 Dec  [Change]                                  [Key]
Due soon: Lab write-up (overdue)  +2 more                              v
+----------+----------+----------+----------+----------+----------+----------+
| Mon 30   | Tue 1    | Wed 2    | Thu 3    | Fri 4    | Sat 5    | Sun 6    |
| 10:00    |          | 09:00    |          |          |          |          |
| Data Str |          | Algo lab |          | Lab w/u  |          |          |
| + Add    | + Add    | + Add    | + Add    | + Add    | + Add    | + Add    |
+----------+----------+----------+----------+----------+----------+----------+
```

Month, 1280x800, read-only overview:

```
Timetable   [Week|Agenda|Month]   < Dec 2026 >                      [Download month]
+------+------+------+------+------+------+------+
| Mon  | Tue  | Wed  | Thu  | Fri  | Sat  | Sun  |
|  1   |  2   |  3   |  4   |  5   |  6   |  7   |
|  .o  |  ..  |  .   |      | (!)  |      |      |
+------+------+------+------+------+------+------+
Key (tap to open)
```

Wireframes are plain ASCII on purpose: they show layout and order, not visual design.

## 6. Unverified and open points

- Apple and Material guidance is not confirmed here. Sections 5.1 and 5.8 should be checked against the Apple Calendar and Material calendar specs before building.
- Holiday display in Month cells is a short bar (`MonthGrid.tsx`), not a name. Whether names belong in the day sheet is a judgement, not tested with users.
- "Next 13 days" for Agenda is a proposal. Real student usage is not measured.
- No user testing. Every recommendation comes from sources and code reading, not from students.
- Holiday data is the static 2026-2027 list (#85); its accuracy is not checked here.

## 7. Implementation plan (small PRs, in order)

Each PR is independent and keeps the app working. Each also keeps tsc, unit tests, lint and the full e2e suite green, and keeps existing test ids unless a spec is updated honestly.

PR 1 - Phone Agenda view (default on phones).
- Files: `Calendar.tsx`, new `components/AgendaList.tsx`, `utils/calendarView.ts` (add 'agenda', default by width).
- Acceptance: at 360x640 the first screen shows today's items and the next day's; the day strip is gone and its spec updated; axe clean in light and dark.

PR 2 - One add entry point and clear types.
- Files: `Calendar.tsx` (toolbar, empty state), `DaySheet.tsx`.
- Acceptance: toolbar has one Add; the form asks for the type first (class, exam, review, study, lab); "+ Add" stays inside a Week day; DaySheet keeps its two adds; the empty-state card matches section 5.6.

PR 3 - One export menu.
- Files: `Calendar.tsx`, `MonthSummaryBar.tsx`, `ExportButtons.tsx` (reuse).
- Acceptance: one toolbar Export opens a menu with "Download all" and "Download this month"; the header disclosure and the Google card's second route are removed; file contents unchanged (existing export specs pass).

PR 4 - Key and Google card behaviour.
- Files: `Legend.tsx`, `Calendar.tsx` (the gcal prompt block).
- Acceptance: the key is folded on every view with a "Key" toggle; the Google card shows once and "Not now" hides it for good.

PR 5 - Tap results and "Open this week".
- Files: `DaySheet.tsx`, `MonthGrid.tsx`, `Calendar.tsx`.
- Acceptance: a day tap in Month opens the day sheet; the sheet has "Open this week"; "+N more" opens the day sheet; a table-driven spec checks each row of section 5.3.

PR 6 - Week view semantics and labels.
- Files: `Calendar.tsx` (week grid), `utils/` (remove the "Week 10" fallback).
- Acceptance: the week is a list of day groups with headings (not a grid with roving tabindex); "Today" is a text button; the week label is never hard-coded; axe clean; keyboard reaches each block and deadline.

Order: PR 1 changes the phone default and lands first. PR 2 and PR 3 are independent. PR 4 and PR 5 depend on PR 2 for the add path. PR 6 last.

## 8. What this document does not decide

- Whether Month stays at all. Kept here as a read-only overview; removing it is a fair alternative if student use shows no need.
- Whether Agenda should also be the desktop default. Week is proposed because desktop has room for seven columns.
- Any data-model change (exams as one-offs already exist from #58).

## 9. Follow-up research

Added to close the gaps listed in sections 3.2 and 3.3: Apple, Material, Outlook, Notion Calendar, Fantastical, Structured, Timepage, Google Classroom, and the engineering write-ups. Section 9.2 says, for each finding, whether it confirms or changes section 5.

Several pages were read in part because the page-text tool caps its output. Each row says so, and no claim below goes beyond the part that was read.

### 9.1 Sources

| # | Source | URL | Status | What I took from it |
|---|---|---|---|---|
| 17 | Apple HIG: Segmented controls | https://developer.apple.com/design/human-interface-guidelines/segmented-controls | Read in part (first 2,000 characters) | A segmented control offers a single choice among closely related options that affect the same view. Segments are usually equal in width. |
| 18 | Apple HIG: Sheets | https://developer.apple.com/design/human-interface-guidelines/sheets | Read in part (first 2,000 characters) | A sheet is for a scoped task closely related to the current view. Cancel or Close discards; Done saves; Back does not dismiss. |
| 19 | Apple Support: change how you view events | URL not kept | Read in an earlier round; no quotable note kept | No claim is made from this source in this section. |
| 20 | Material Design 3: Date pickers | https://m3.material.io/components/date-pickers/guidelines | Read in part (first 3,000 characters) | Three variants: docked, modal, modal input. Typed entry and the calendar are both available. On compact screens the picker sits in a dialog. |
| 21 | Material Design 3: Bottom sheets | https://m3.material.io/components/bottom-sheets/guidelines | Read in part (first 3,000 characters) | A modal bottom sheet sits in front of the app and stays until it is confirmed or dismissed. A standard sheet sits beside the main content. |
| 22 | LinkedIn Engineering: Open-sourcing the Day View UI library (2019) | https://www.linkedin.com/blog/engineering/open-source/open-sourcing-our-day-view-ui-library-for-making-meetings-easier | Read in part (first 5,000 characters) | Existing libraries either stacked overlapping events or listed them. LinkedIn wrote its own layout so that overlapping events sit in equal side-by-side columns. |
| 23 | Google Classroom help, answer 6272985 | support.google.com, answer 6272985 | Read in an earlier round | Due dates appear in Classroom's own calendar on a computer. Google Calendar sync carries them to phones. |
| 24 | Fantastical: calendar views (iPhone) | Fantastical help, calendar views | Read in an earlier round | Opens on a day with a date ticker strip. A pull-down reveals the month. Day, Week and Month open full screen. |
| 25 | Outlook: Month view and mobile calendar views | Microsoft support, Outlook calendar | Read in an earlier round | Mobile offers Agenda, Day, 3-Day and Month. What a tap on an event does is not documented. |
| 26 | Notion Calendar help | Notion help, calendar pages | Read in an earlier round | Week and Month views. A gap in the mobile month view is reported by users; the docs do not confirm it. |
| 27 | Structured (iPhone) | Structured app help | Read in an earlier round | A timeline day view puts tasks, routines and Apple Calendar events in one list per day. |
| 28 | Timepage (iPhone widgets) | Timepage support, widgets | Read in an earlier round | Widgets come in several sizes, including Month, Today and Week. The support pages do not show day previews in the Month widget; the earlier round reported none. |

Search results only (not opened): Todoist, Canvas, Sunsama and My Study Life (already listed in 3.2). Engineering search returned Mantine's mobile month view, SAP Fiori, CoreUI and Canonical pages; none was opened. No Notion, Linear or Cron calendar engineering write-up was found, so that gap in 3.3 is closed as "not found".

### 9.2 What each finding means for section 5

| Finding | Confirms or changes | Note |
|---|---|---|
| Apple segmented control: closely related views | Confirms 5.1 | The Agenda / Week / Month switch is a choice among views of the same content. |
| Apple sheets: scoped task, one clear close action | Confirms 5.3 | The day sheet is a scoped task. Add to PR 5 acceptance: the sheet has one labelled close control (Done or Close). |
| Material date picker: typed entry plus calendar; dialog on compact screens | Changes 5.1 | Agenda shows today plus 13 days with no way to reach a later date except Week or Month. Add a date jump to the Agenda header in PR 1. |
| Material modal bottom sheet | Confirms 5.2 and 5.3 | Supports the export menu and the day sheet as modal sheets on phones. Choice of sheet over dialog is optional. |
| LinkedIn: overlapping events in side-by-side columns | Changes 6 and 7 | Section 5 does not cover overlapping blocks. Add an open point, and add to PR 6 acceptance: overlapping blocks sit side by side. I did not check the current week-grid code for overlap handling in this round. |
| Google Classroom: a computer calendar; phones get it through Google Calendar sync | Confirms 5.5 | The Google card is an export prompt, not a view. |
| Fantastical: a date ticker strip above the day view, pull-down for the month | Changes 5.1 and 5.8 | Keeping a one-line date ticker above Agenda would keep the "where am I" cue without the seven buttons. An open choice for PR 1. |
| Outlook: Agenda, Day, 3-Day and Month on mobile | Confirms 5.1 | Supports Agenda as the phone view. Event-tap behaviour is not documented, so 5.3 stays our decision and is not sourced. |
| Structured: tasks and classes in one day list | Confirms 5.4 | Supports one list with different markers for classes and deadlines. |
| Notion: Week and Month; mobile month gap reported by users | Confirms 5.1 | Supports a read-only Month that is not the phone default. The gap is user-reported, not confirmed in the docs. |
| Timepage: no day previews in the Month widget | Confirms 5.1 | Supports no chips in phone Month cells. |
| Engineering search: no Notion, Linear or Cron write-up | No change | Closes the gap in 3.3 as "not found". |

### 9.3 Effects on sections 6 and 7

- New open point (section 6): overlapping classes and deadlines in one day are not covered. Source: LinkedIn (22). Add to PR 6.
- New open point (section 6): a way to reach dates beyond 13 days on Agenda. Source: Material (20). Add to PR 1.
- New open choice (section 8): keep a one-line date ticker above Agenda on phones. Source: Fantastical (24). Not decided here.
- Unchanged: the tap results in 5.3 for Agenda items and Outlook-style event taps. No source documents them, so they remain our decision.
