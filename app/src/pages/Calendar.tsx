import React, { useEffect, useRef, useState, useMemo } from 'react';
import { confirmAction } from '../lib/confirm';
import { Clock, CalendarClock, ChevronLeft, ChevronRight, Plus, X, Download, CalendarDays, CalendarRange, List } from 'lucide-react';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { useDialog } from '../lib/useDialog';
import { exportMonth, exportTimetable } from '../lib/exportTimetable';
import { GCAL_PROMPT_KEY, hintDone, markHintDone } from '../utils/calendarHints';
import { clashingIds, findClashes, isOneOff, toMinutes } from '../utils/timetable';
import type { StudySession } from '../types';
import { Legend } from '../components/Legend';
import { CLASS_TYPE_META, DONE_DOT, KIND_META } from '../utils/kinds';
import { LIMITS, localDateISO } from '../utils/limits';
import type { Assignment } from '../types';
import { MonthGrid } from '../components/MonthGrid';
import { MonthSummaryBar } from '../components/MonthSummaryBar';
import { holidayOn } from '../utils/kenyaHolidays';
import { DaySheet } from '../components/DaySheet';
import { AssignmentModal } from '../components/AssignmentModal';
import { KindBadge } from '../components/KindBadge';
import { SemesterPrompt } from '../components/SemesterPrompt';
import { CoursePicker } from '../components/CoursePicker';
import { KAI_ON, KaiImport } from '../components/KaiImport';
import { SelectCheck, SelectionBar, SelectToggle } from '../components/BulkSelect';
import { safeHref } from '../utils/miniMarkdown';
import { useIsPhone } from '../lib/useIsPhone';
import { addDays, classesOn, dayOfWeekOf, deadlinesByDate, findBusyWeek, inTerm, meetsOn, monthLabel, monthSummary, selectPendingDeadlines, type Term } from '../utils/calendarMonth';
import { kindOf } from '../utils/kinds';
import { readCalendarView, saveCalendarView, type CalendarView } from '../utils/calendarView';
import { dueSoonTone } from '../utils/deadlineEmphasis';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "7 Sep 2026" */
const shortDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${SHORT_MONTHS[m - 1]} ${y}`;
};

/** One due-soon item: its date badge, title and kind (the colour tone is set by the caller). */
const dueRow = (a: Assignment, today: string) => {
  const t = dueSoonTone(a.dueDate, today);
  return (
    <>
      <span title={a.dueDate} className={`shrink-0 rounded border px-1.5 py-px font-medium tabular-nums ${t.badge}`}>
        {t.label}
      </span>
      <span className={t.tone === 'overdue' || t.tone === 'today' ? 'font-medium text-zinc-900 dark:text-zinc-50' : ''}>{a.title}</span>
      {kindOf(a) !== 'assignment' && <KindBadge kind={kindOf(a)} />}
    </>
  );
};

export const CalendarPage: React.FC = () => {
  const { sessions, assignments, addSession, updateSession, deleteSession, setActiveTab } = useStudyFlowStore();
  const semesterStart = useStudyFlowStore((s) => s.user.semesterStart);
  const semesterEnd = useStudyFlowStore((s) => s.user.semesterEnd);
  // Weekly classes show only inside the semester; with no dates set they show every week.
  const term = useMemo<Term>(() => ({ start: semesterStart, end: semesterEnd }), [semesterStart, semesterEnd]);
  // Term dates are set on the Settings page, the one place for them.
  const openSettings = () => setActiveTab('settings');
  const [exportDeadlines, setExportDeadlines] = useState(true);
  const [exportClasses, setExportClasses] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);
  const [promptDone, setPromptDone] = useState(() => hintDone(GCAL_PROMPT_KEY));

  // On a phone the week shows one day at a time (a strip of day buttons picks it), so there is no seven-screen scroll.
  const isPhone = useIsPhone();
  // Agenda, week or month, which month is shown, the day whose list is open, and the deadline being added or edited from a day.
  // Kept on this device, so a student who prefers Month does not land back on Week every visit.
  const [view, setViewState] = useState<CalendarView>(() => readCalendarView(undefined, isPhone));
  const setView = (v: CalendarView) => {
    setViewState(v);
    saveCalendarView(v);
  };
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  });
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [deadlineDialog, setDeadlineDialog] = useState<{ date?: string; edit?: Assignment } | null>(null);
  const todayISO = localDateISO();
  const deadlines = useMemo(() => deadlinesByDate(assignments, { withoutSample: false }), [assignments]);
  const summary = useMemo(() => monthSummary(deadlines, monthCursor.year, monthCursor.month), [deadlines, monthCursor]);
  const dueSoon = useMemo(() => selectPendingDeadlines(assignments).slice(0, 3), [assignments]);
  // One notice above the grid carries both the busy-week heads-up and the due-soon list.
  const busyWeek = useMemo(() => findBusyWeek(assignments, todayISO), [assignments, todayISO]);
  const stepMonth = (by: number) =>
    setMonthCursor((c) => {
      const t = c.year * 12 + (c.month - 1) + by;
      return { year: Math.floor(t / 12), month: (t % 12) + 1 };
    });

  const [kaiOpen, setKaiOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  // The block being edited, or null when adding a new one.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:30');
  const [sessionType, setSessionType] = useState<StudySession['type']>('lecture');
  const [sessionMode, setSessionMode] = useState<'physical' | 'online'>('physical');
  const [sessionLocation, setSessionLocation] = useState('');
  const [selected, setSelected] = useState<Set<string> | null>(null);
  // The date of a one-off block (exam or review), "YYYY-MM-DD".
  const [date, setDate] = useState('');
  const [dateMissing, setDateMissing] = useState(false);
  const oneOff = isOneOff(sessionType);

  const weekDays = useMemo(() => {
    const now = new Date();
    const currentDay = now.getDay();
    const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(now);
    monday.setDate(now.getDate() + distanceToMonday + weekOffset * 7);

    return DAYS.map((name, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const isToday = d.toDateString() === now.toDateString();
      return {
        date: localDateISO(d),
        dayName: name,
        dayNumber: (i + 1) % 7, // Mon = 1 ... Sat = 6, Sun = 0 (same as StudySession.dayOfWeek)
        dateNumber: d.getDate(),
        monthName: d.toLocaleDateString('en-US', { month: 'short' }),
        isToday
      };
    });
  }, [weekOffset]);

  // The Agenda lists today and the next 13 days; days with nothing on them are skipped.
  const agendaDays = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(todayISO, i)), [todayISO]);

  const weekRangeLabel = useMemo(() => {
    const first = weekDays[0];
    const last = weekDays[6];
    return `${first.monthName} ${first.dateNumber} – ${last.monthName} ${last.dateNumber}`;
  }, [weekDays]);

  const clashing = useMemo(() => clashingIds(sessions, term), [sessions, term]);
  // This week is wholly outside the semester, so its weekly classes are hidden: say so, or the empty week looks like lost data.
  const weekOutsideTerm = useMemo(
    () => (term.start || term.end ? weekDays.every((d) => !inTerm(d.date, term)) && sessions.some((s) => !s.date) : false),
    [weekDays, term, sessions]
  );
  const timesInvalid = toMinutes(endTime) <= toMinutes(startTime);
  const [titleMissing, setTitleMissing] = useState(false);
  const newClashes = useMemo(
    () =>
      timesInvalid || (oneOff && !date)
        ? []
        : findClashes(
            sessions.filter((s) => s.id !== editingId),
            oneOff ? { dayOfWeek: dayOfWeekOf(date), date, startTime, endTime } : { dayOfWeek, startTime, endTime },
            term
          ),
    [sessions, editingId, dayOfWeek, date, oneOff, startTime, endTime, timesInvalid, term]
  );

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
  };
  const dialogRef = useDialog(modalOpen, closeModal);

  /** The date a weekday falls on in the week shown: where the date picker of an exam or review starts. */
  const dateInShownWeek = (day: number) => weekDays.find((d) => d.dayNumber === day)?.date ?? todayISO;

  const openAdd = (day?: number, onDate?: string) => {
    setEditingId(null);
    setTitle('');
    setCourse('');
    setStartTime('10:00');
    setEndTime('11:30');
    setSessionType('lecture');
    setSessionMode('physical');
    setSessionLocation('');
    if (day !== undefined) setDayOfWeek(day);
    setDate(onDate ?? (day !== undefined ? dateInShownWeek(day) : todayISO));
    setTitleMissing(false);
    setDateMissing(false);
    setModalOpen(true);
  };

  const openEdit = (session: StudySession) => {
    setEditingId(session.id);
    setTitle(session.title);
    setCourse(session.course);
    setDayOfWeek(session.dayOfWeek);
    // An exam or review saved before blocks had dates starts on its weekday in the week shown.
    setDate(session.date ?? dateInShownWeek(session.dayOfWeek));
    setStartTime(session.startTime);
    setEndTime(session.endTime);
    setSessionType(session.type);
    setSessionMode(session.mode ?? 'physical');
    setSessionLocation(session.location ?? '');
    setTitleMissing(false);
    setDateMissing(false);
    setModalOpen(true);
  };

  // A class picked in the search palette opens its edit dialog here.
  const pendingOpen = useStudyFlowStore((s) => s.pendingOpen);
  const requestOpen = useStudyFlowStore((s) => s.requestOpen);
  useEffect(() => {
    if (pendingOpen?.kind !== 'class') return;
    const session = sessions.find((s) => s.id === pendingOpen.id);
    if (session) openEdit(session);
    requestOpen(null);
  }, [pendingOpen, requestOpen, sessions, openEdit]);

  const handleSaveSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setTitleMissing(true);
      return;
    }
    if (oneOff && !date) {
      setDateMissing(true);
      return;
    }
    if (timesInvalid) return;

    // A one-off block keeps its date (and that date's weekday); a weekly one has none, so an exam changed to a lecture loses it.
    const when = oneOff ? { dayOfWeek: dayOfWeekOf(date), date } : { dayOfWeek, date: undefined };
    const data = {
      title: title.trim(),
      course: course.trim() || 'General',
      ...when,
      startTime,
      endTime,
      type: sessionType,
      mode: sessionMode,
      ...(sessionLocation.trim() ? { location: sessionLocation.trim() } : { location: undefined })
    };
    if (editingId) updateSession(editingId, data);
    else addSession(data);
    closeModal();
  };

  const handleDeleteEditing = async () => {
    if (!editingId) return;
    const id = editingId;
    const once = sessions.find((s) => s.id === id)?.date;
    if (!(await confirmAction({ title: 'Delete this block?', body: once ? 'It is removed from your timetable.' : 'It is removed from every week of your timetable.', confirmLabel: 'Delete block' }))) return;
    deleteSession(id);
    closeModal();
  };

  // Something overdue or due today makes the Due soon strip stand out as a whole.
  const dueUrgent = dueSoon.some((a) => a.dueDate <= todayISO);

  const dayItems = (date: string) => ({
    items: sessions.filter((s) => meetsOn(s, date, term)).sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime)),
    due: deadlines.get(date) ?? [],
  });

  // One day's classes in time order, then its deadlines; the Agenda and the phone week both show days this way.
  const dayList = (date: string) => {
    const { items, due } = dayItems(date);
    return (
<ul className="mt-2 space-y-1.5">
            {items.map((session) => {
              const href = session.mode === 'online' && session.location ? safeHref(session.location) : null;
              return (
              <li key={session.id} data-class-type={session.type} className="relative rounded-md">
                <button
                  type="button"
                  inert={!!selected}
                  onClick={() => openEdit(session)}
                  className={`w-full min-h-[44px] flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md border border-l-4 bg-zinc-50/70 dark:bg-zinc-850/60 px-2.5 py-1.5 text-left text-xs cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border-zinc-200/80 dark:border-zinc-800/80 ${CLASS_TYPE_META[session.type]?.edge ?? 'border-l-zinc-400'}`}
                >
                  <span className="sr-only">Edit </span>
                  <span className="flex-1 min-w-0 font-medium text-zinc-900 dark:text-zinc-100 [overflow-wrap:anywhere]">{session.title}</span>
                        <span className="w-24 shrink-0 tabular-nums font-medium text-zinc-600 dark:text-zinc-400">
                    {session.startTime} - {session.endTime}
                  </span>
                  {clashing.has(session.id) && <span className="shrink-0 font-medium text-amber-800 dark:text-amber-300">Clashes with another block</span>}
                  <span className="shrink-0 text-zinc-600 dark:text-zinc-400">{CLASS_TYPE_META[session.type]?.label ?? session.type}</span>
                  {session.mode === 'online' && <span className="shrink-0 px-1.5 py-0.5 rounded text-[11px] font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">Online</span>}
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="shrink-0 font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2"
                    >
                      Join
                    </a>
                  ) : session.location ? (
                    <span className="shrink-0 text-zinc-600 dark:text-zinc-400">· {session.location}</span>
                  ) : null}
                </button>
                {selected && (
                  <SelectCheck
                    corner="right"
                    label={`Select ${session.title}`}
                    checked={selected.has(session.id)}
                    onChange={() =>
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (next.has(session.id)) next.delete(session.id);
                        else next.add(session.id);
                        return next;
                      })
                    }
                  />
                )}
              </li>
              );
            })}
            {due.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => setDeadlineDialog({ edit: a })}
                  className="w-full min-h-[44px] flex items-center gap-2 rounded-md border border-zinc-200 dark:border-zinc-700 px-2.5 py-1.5 text-left text-xs cursor-pointer hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60"
                >
                  <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-[3px] shrink-0 ${a.status === 'completed' ? DONE_DOT : KIND_META[kindOf(a)].dot}`} />
                  <span className={`flex-1 min-w-0 [overflow-wrap:anywhere] ${a.status === 'completed' ? 'line-through text-zinc-600 dark:text-zinc-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
                    <span className="sr-only">Deadline: </span>
                    {a.title}
                  </span>
                  {kindOf(a) !== 'assignment' && a.status !== 'completed' && <KindBadge kind={kindOf(a)} />}
                </button>
              </li>
            ))}
</ul>
    );
  };

  // On a phone the week is a list of days; scroll today into view when it is shown.
  const todayRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (view === 'week' && isPhone) todayRef.current?.scrollIntoView({ block: 'nearest' });
  }, [view, isPhone, weekOffset]);

  // One card for what is still missing (semester dates, the first class): above the grid in Week and Month, under today in Agenda.
  const setupCards = <SemesterPrompt start={semesterStart} end={semesterEnd} today={todayISO} empty={sessions.length === 0} onAdd={() => openAdd()} onOpen={openSettings} />;

  return (
    <div className="space-y-3 animate-fade-in pb-32 md:pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="sr-only md:not-sr-only text-3xl md:text-4xl font-semibold text-zinc-900 dark:text-zinc-50 tracking-tight">Timetable</h1>
          <p className="hidden md:block text-xs text-zinc-600 dark:text-zinc-400 font-sans">Your weekly classes and study blocks.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap sm:justify-end">
          {sessions.length > 0 && !selected && view !== 'month' && (
            <SelectToggle onClick={() => setSelected(new Set())} />
          )}

          <details open={exportOpen} onToggle={(e) => setExportOpen(e.currentTarget.open)} data-testid="export-menu" className="relative">
            <summary
              title="Download your timetable as an .ics file for Apple, Google or Outlook Calendar"
              className="min-h-[44px] md:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-surface-dark hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium text-xs transition shadow-2xs cursor-pointer list-none [&::-webkit-details-marker]:hidden"
            >
              <Download className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>Export</span>
            </summary>
            <div className="absolute right-0 z-20 mt-1 w-72 max-w-[calc(100vw-2rem)] space-y-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-surface-dark p-3 shadow-lg text-xs text-zinc-700 dark:text-zinc-300">
              <label className="flex items-center gap-2 min-h-[44px] md:min-h-0">
                <input type="checkbox" checked={exportDeadlines} onChange={(e) => setExportDeadlines(e.target.checked)} />
                Deadlines (assignments, exams and tests, with reminders)
              </label>
              <label className="flex items-center gap-2 min-h-[44px] md:min-h-0">
                <input type="checkbox" checked={exportClasses} onChange={(e) => setExportClasses(e.target.checked)} />
                Classes (one repeating event per class)
              </label>
              <button
                type="button"
                onClick={() => {
                  exportTimetable({ classes: exportClasses, deadlines: exportDeadlines });
                  setPromptDone(true);
                }}
                className="w-full min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-medium cursor-pointer"
              >
                Download all (.ics)
              </button>
              <button
                type="button"
                onClick={() => exportMonth(monthCursor.year, monthCursor.month)}
                className="w-full min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-600 font-medium cursor-pointer"
              >
                Download this month (.ics)
              </button>
              <p>Google Calendar on the web: open Settings, then Import and export, choose the downloaded file and pick the StudyFlow calendar. On Android: open the downloaded file and choose Calendar.</p>
              <p>Changed a deadline? Export again and re-import the file. Apps that match events by ID will update them instead of adding copies.</p>
            </div>
          </details>

          <div role="group" aria-label="Calendar view" className="flex items-center gap-1 bg-surface-light dark:bg-surface-dark border border-zinc-200/80 dark:border-zinc-800/80 rounded-lg p-0.5 shadow-2xs">
            {(['agenda', 'week', 'month'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] md:min-h-0 px-3 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer ${
                  view === v ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {v === 'agenda' ? <List className="h-3.5 w-3.5" aria-hidden="true" /> : v === 'week' ? <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" /> : <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />}
                {v}
              </button>
            ))}
          </div>

          {view === 'month' && (
            <div className="flex items-center gap-1 bg-surface-light dark:bg-surface-dark border border-zinc-200/80 dark:border-zinc-800/80 rounded-lg p-0.5 shadow-2xs">
              <button
                onClick={() => stepMonth(-1)}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 p-1 rounded text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span data-testid="month-label" className="text-xs tabular-nums font-medium text-zinc-800 dark:text-zinc-200 px-2 min-w-[120px] text-center">
                {monthLabel(monthCursor.year, monthCursor.month)}
              </span>
              <button
                onClick={() => stepMonth(1)}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 p-1 rounded text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                aria-label="Next month"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {view === 'week' && (
          <div className="flex items-center gap-1 bg-surface-light dark:bg-surface-dark border border-zinc-200/80 dark:border-zinc-800/80 rounded-lg p-0.5 shadow-2xs">
            <button
              onClick={() => setWeekOffset((prev) => prev - 1)}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 p-1 rounded text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
              aria-label="Previous week"
              title="Previous week"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="text-xs tabular-nums font-medium text-zinc-800 dark:text-zinc-200 px-2 min-w-[140px] text-center">
              {weekRangeLabel}
            </span>
            <button
              onClick={() => setWeekOffset((prev) => prev + 1)}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 p-1 rounded text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
              aria-label="Next week"
              title="Next week"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          )}

          {view === 'week' && weekOffset !== 0 && (
            <button
              onClick={() => setWeekOffset(0)}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 px-2.5 py-1.5 rounded-lg font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 text-xs transition"
            >
              Today
            </button>
          )}
          
          {KAI_ON && (
            <button
              type="button"
              onClick={() => setKaiOpen(true)}
              className="min-h-[44px] md:min-h-0 whitespace-nowrap shrink-0 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-600 font-medium cursor-pointer"
            >
              Import with Kai
            </button>
          )}
          <button
            onClick={() => openAdd()}
            className="min-h-[44px] md:min-h-0 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white/90 text-white dark:text-zinc-900 font-medium text-xs transition shadow-2xs active:scale-95 sf-bottom-bar max-md:fixed max-md:bottom-[4.75rem] max-md:right-4 max-md:z-30 max-md:shadow-lg max-md:px-4"
          >
            <Plus className="h-3.5 w-3.5" /> <span>Add block</span>
          </button>
        </div>
      </div>

      {kaiOpen && <KaiImport term={term} onClose={() => setKaiOpen(false)} />}

      {selected && (
        <SelectionBar
          count={selected.size}
          total={sessions.length}
          onSelectAll={() => setSelected(new Set(sessions.map((s) => s.id)))}
          onClearAll={() => setSelected(new Set())}
          onCancel={() => setSelected(null)}
          onDelete={async () => {
            const ids = [...selected];
            const ok = await confirmAction({
              title: `Delete ${ids.length} ${ids.length === 1 ? 'block' : 'blocks'}?`,
              body: 'Selected timetable blocks will be removed.',
              confirmLabel: `Delete ${ids.length}`
            });
            if (!ok) return;
            ids.forEach((id) => deleteSession(id));
            setSelected(null);
          }}
        />
      )}

      {view !== 'agenda' && setupCards}

      {busyWeek && dueSoon.length === 0 && (
        <p role="note" data-testid="busy-week" className="flex items-center gap-1.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-200">
          <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {busyWeek.label}
        </p>
      )}

      {/* One line: the busy-week heads-up and the next deadline. Expands to the full due-soon list. */}
      {dueSoon.length > 0 && (
        <details data-testid="due-soon" data-urgent={dueUrgent ? 'true' : undefined} className="rounded-lg border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark px-3 text-xs">
          <summary className="flex flex-wrap items-center gap-x-3 gap-y-1 min-h-[44px] cursor-pointer">
            {busyWeek && (
              <span data-testid="busy-week" className="flex items-center gap-1.5 font-medium text-amber-900 dark:text-amber-200">
                <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {busyWeek.label}
              </span>
            )}
            <span className="flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Due soon
            </span>
            <span data-tone={dueSoonTone(dueSoon[0].dueDate, todayISO).tone} className="flex items-center gap-1.5 text-zinc-800 dark:text-zinc-200 [overflow-wrap:anywhere]">
              {dueRow(dueSoon[0], todayISO)}
            </span>
            {dueSoon.length > 1 && <span className="text-zinc-600 dark:text-zinc-400">+{dueSoon.length - 1} more</span>}
          </summary>
          {dueSoon.length > 1 && (
            <ul aria-label="Later due soon" className="flex flex-wrap gap-x-4 gap-y-1.5 pb-2">
              {dueSoon.slice(1).map((a) => (
                <li key={a.id} data-tone={dueSoonTone(a.dueDate, todayISO).tone} className="flex items-center gap-1.5 text-zinc-800 dark:text-zinc-200 [overflow-wrap:anywhere]">
                  {dueRow(a, todayISO)}
                </li>
              ))}
            </ul>
          )}
        </details>
      )}

      {!promptDone && (dueSoon.length > 0 || sessions.some((s) => !s.sample)) && (
        <div data-testid="gcal-prompt" className="rounded-lg border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark p-3 text-xs text-zinc-700 dark:text-zinc-300">
          <p className="font-semibold text-zinc-900 dark:text-zinc-50">Add your schedule to Google Calendar?</p>
          <p className="mt-0.5">This downloads a file you add to Google Calendar yourself. It is not a live sync, so download it again after you change a deadline.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => setExportOpen(true)} className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-medium cursor-pointer">
              Choose what to add
            </button>
            <button type="button" onClick={() => { markHintDone(GCAL_PROMPT_KEY); setPromptDone(true); }} className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-600 font-medium cursor-pointer">
              Not now
            </button>
          </div>
        </div>
      )}

      {(view === 'month' || sessions.length > 0) && <Legend show={view === 'month' ? ['month', 'classTypes', 'kinds'] : ['classTypes', 'kinds']} />}

      {view === 'month' && (
        <MonthGrid year={monthCursor.year} month={monthCursor.month} sessions={sessions} term={term} deadlines={deadlines} today={todayISO} onSelectDay={setSelectedDate} />
      )}

      {view === 'month' && (
        <MonthSummaryBar summary={summary} monthName={monthLabel(monthCursor.year, monthCursor.month)} onDownload={() => exportMonth(monthCursor.year, monthCursor.month)} />
      )}

      {view === 'week' && weekOutsideTerm && (
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          Outside your semester ({[term.start && `from ${shortDate(term.start)}`, term.end && `to ${shortDate(term.end)}`].filter(Boolean).join(' ')}), so weekly classes are hidden.{' '}
          <button
            type="button"
            onClick={openSettings}
            className="font-medium text-zinc-800 dark:text-zinc-200 underline underline-offset-2 hover:text-zinc-950 dark:hover:text-white min-h-[44px] md:min-h-0 cursor-pointer"
          >
            Change dates
          </button>
        </p>
      )}

      {view === 'week' && isPhone && sessions.length > 0 && (
        <ol data-testid="week-days" aria-label="Week, day by day" className="space-y-2">
          {weekDays.map((day) => {
            const { items, due } = dayItems(day.date);
            const holiday = holidayOn(day.date);
            return (
              <li key={day.date} ref={day.isToday ? todayRef : undefined} className={`rounded-xl border p-3 ${day.isToday ? 'border-blue-400 dark:border-blue-600 bg-blue-50/30 dark:bg-blue-950/20' : 'border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark'}`}>
                <h3 className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  <span>{day.dayName} {day.dateNumber} {day.monthName}</span>
                  {day.isToday && <span className="text-xs tabular-nums px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300 font-semibold">Today</span>}
                  {holiday && <span data-testid="week-holiday" className="text-xs font-normal text-zinc-600 dark:text-zinc-400">{holiday}</span>}
                </h3>
                {items.length === 0 && due.length === 0 ? <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">Nothing scheduled</p> : dayList(day.date)}
              </li>
            );
          })}
        </ol>
      )}

      {/* The Agenda: today and the next 13 days, one card per day with items. Tapping a day opens its day sheet. */}
      {view === 'agenda' && (
        <ol data-testid="agenda" aria-label="Upcoming days" className="space-y-3">
          {agendaDays.map((date) => {
            const isToday = date === todayISO;
            const { items, due } = dayItems(date);
            if (!isToday && items.length === 0 && due.length === 0) return null;
            const label = new Date(`${date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
            const holiday = holidayOn(date);
            return (
              <React.Fragment key={date}>
              <li data-testid="agenda-day" className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark p-3">
                <h3 className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <button type="button" onClick={() => setSelectedDate(date)} className="min-h-[44px] inline-flex items-center text-left text-sm font-semibold text-zinc-900 dark:text-zinc-100 cursor-pointer hover:underline underline-offset-2">
                    {label}
                  </button>
                  {isToday && <span className="text-xs tabular-nums px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300 font-semibold">Today</span>}
                  {holiday && <span className="text-xs text-zinc-600 dark:text-zinc-400">{holiday}</span>}
                </h3>
                {dayList(date)}
                {isToday && items.length === 0 && due.length === 0 && <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">Nothing scheduled today.</p>}
              </li>
              {isToday && <li className="list-none">{setupCards}</li>}
              </React.Fragment>
            );
          })}
        </ol>
      )}

      {/* The week: one column per day */}
      {view === 'week' && !isPhone && sessions.length > 0 && (
      <div data-testid="week-grid" className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark shadow-2xs overflow-hidden">
        <div className="grid grid-cols-1 xl:grid-cols-7 divide-y xl:divide-y-0 xl:divide-x divide-zinc-200/80 dark:divide-zinc-800/80 xl:min-h-[500px]">
          {weekDays.map((day) => {
            const daySessions = sessions
              .filter((s) => meetsOn(s, day.date, term))
              .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));

            return (
              <div
                key={day.dayName}
                className={`p-3 flex flex-col justify-between transition-colors ${
                  day.isToday 
                    ? 'bg-blue-50/20 dark:bg-blue-950/20' 
                    : ''
                }`}
              >
                <div>
                  {/* Day Header */}
                  <div className="flex items-center justify-between pb-2 border-b border-zinc-100 dark:border-zinc-800/80 mb-2.5">
                    <div>
                      <span className="text-xs tabular-nums font-medium text-zinc-600 dark:text-zinc-400">{day.dayName}</span>
                      <h3 className="text-xs font-medium text-zinc-900 dark:text-zinc-100 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>{day.monthName} {day.dateNumber}</span>
                        {day.isToday && (
                          <span className="text-xs tabular-nums px-1 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300 font-semibold">Today</span>
                        )}
                      </h3>
                      {holidayOn(day.date) && <p data-testid="week-holiday" className="text-xs text-zinc-600 dark:text-zinc-400">{holidayOn(day.date)}</p>}
                    </div>
                    {day.isToday && (
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                    )}
                  </div>

                  {/* Day's Scheduled Blocks */}
                  <div className="space-y-2">
                    {daySessions.length === 0 ? (
                      <div className="py-12 text-center text-zinc-600 dark:text-zinc-400">
                        <p className="text-xs tabular-nums">No blocks</p>
                      </div>
                    ) : (
                      daySessions.map((session) => (
                        <div
                          key={session.id}
                          data-class-type={session.type}
                          className={`rounded-md border border-l-4 text-xs transition relative group bg-zinc-50/70 dark:bg-zinc-850/60 text-zinc-900 dark:text-zinc-100 ${
                            CLASS_TYPE_META[session.type]?.edge ?? 'border-l-zinc-400'
                          } ${clashing.has(session.id) ? 'border-amber-400 dark:border-amber-600' : 'border-zinc-200/80 dark:border-zinc-800/80'}`}
                        >
                          <button
                            type="button"
                            inert={!!selected}
                            onClick={() => openEdit(session)}
                            title="Tap to edit"
                            className="block w-full min-h-[44px] text-left p-2 pr-8 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800/60 cursor-pointer"
                          >
                            <span className="block tabular-nums text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-0.5">
                              <span className="sr-only">Edit </span>
                              {session.course.split('—')[0].trim()}
                              <span className="font-normal"> · {CLASS_TYPE_META[session.type]?.label ?? session.type}</span>
                              {session.mode === 'online' && <span className="ml-1 px-1 py-0.5 rounded text-[10px] font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">Online</span>}
                            </span>
                            <span className="font-medium text-zinc-900 dark:text-zinc-100 text-xs leading-snug line-clamp-2">{session.title}</span>
                            <span className="mt-1 flex items-center gap-1 text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                              <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                              {session.startTime} - {session.endTime}
                            </span>
                            {session.location && (
                              <span className="mt-0.5 block truncate text-[11px] text-zinc-600 dark:text-zinc-400">
                                {session.mode === 'online' ? 'Online link' : session.location}
                              </span>
                            )}
                            {clashing.has(session.id) && (
                              <span className="mt-1 block text-xs font-medium text-amber-800 dark:text-amber-300">Clashes with another block</span>
                            )}
                          </button>
                          {selected && (
                            <SelectCheck
                              corner="right"
                              label={`Select ${session.title}`}
                              checked={selected.has(session.id)}
                              onChange={() =>
                                setSelected((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(session.id)) next.delete(session.id);
                                  else next.add(session.id);
                                  return next;
                                })
                              }
                            />
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await confirmAction({ title: `Delete ${session.title}?`, body: session.date ? 'It is removed from your timetable.' : 'It is removed from every week of your timetable.', confirmLabel: 'Delete block' });
                              if (ok) deleteSession(session.id);
                            }}
                            className="hidden [@media(hover:hover)]:flex items-center justify-center max-sm:min-h-[44px] max-sm:min-w-[44px] absolute top-1 right-1 max-sm:top-0 max-sm:right-0 opacity-0 group-hover:opacity-100 focus:opacity-100 transition p-1 hover:text-rose-700 dark:hover:text-rose-300"
                            title="Delete block"
                            aria-label={`Delete block ${session.title}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Deadlines due on this day */}
                  {(deadlines.get(day.date) ?? []).length > 0 && (
                    <ul aria-label={`Deadlines on ${day.dayName} ${day.dateNumber}`} data-testid="week-deadlines" className="mt-2 space-y-1">
                      {(deadlines.get(day.date) ?? []).map((a) => (
                        <li key={a.id}>
                          <button
                            type="button"
                            onClick={() => setDeadlineDialog({ edit: a })}
                            className="w-full min-h-[44px] flex items-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-zinc-900/40 px-2 py-1 text-left text-xs cursor-pointer hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60"
                          >
                            <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-[3px] shrink-0 ${a.status === 'completed' ? DONE_DOT : KIND_META[kindOf(a)].dot}`} />
                            <span className={`flex-1 min-w-0 [overflow-wrap:anywhere] ${a.status === 'completed' ? 'line-through text-zinc-600 dark:text-zinc-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
                              <span className="sr-only">Deadline: </span>
                              {a.title}
                            </span>
                            {kindOf(a) !== 'assignment' && a.status !== 'completed' && <KindBadge kind={kindOf(a)} />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Quick Add slot button */}
                <button
                  onClick={() => openAdd(day.dayNumber, day.date)}
                  className="min-h-[44px] md:min-h-0 mt-3 w-full py-1 rounded-md border border-dashed border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 text-xs tabular-nums transition"
                >
                  + Add block
                </button>
              </div>
            );
          })}
        </div>
      </div>
      )}

      <DaySheet
        date={selectedDate}
        classes={selectedDate ? classesOn(sessions, selectedDate, term) : []}
        deadlines={selectedDate ? (deadlines.get(selectedDate) ?? []) : []}
        onClose={() => setSelectedDate(null)}
        onAddDeadline={(date) => {
          setSelectedDate(null);
          setDeadlineDialog({ date });
        }}
        onAddClass={(dow) => {
          const onDate = selectedDate ?? undefined;
          setSelectedDate(null);
          openAdd(dow, onDate);
        }}
        onEditDeadline={(a) => {
          setSelectedDate(null);
          setDeadlineDialog({ edit: a });
        }}
        onEditClass={(s) => {
          setSelectedDate(null);
          openEdit(s);
        }}
      />

      <AssignmentModal
        isOpen={deadlineDialog !== null}
        onClose={() => setDeadlineDialog(null)}
        assignmentToEdit={deadlineDialog?.edit ?? null}
        initialDueDate={deadlineDialog?.date}
      />

      {/* Add Session Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/60 dark:bg-black/80 backdrop-blur-sm animate-fade-in motion-reduce:animate-none"
          onClick={closeModal}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? 'Edit block' : 'Add a block'}
            onClick={(e) => e.stopPropagation()}
            className="bg-surface-light dark:bg-surface-dark rounded-xl w-full max-w-md shadow-2xl border border-zinc-200/80 dark:border-zinc-800/80 overflow-hidden transition-colors max-h-[calc(100dvh-2rem)] overflow-y-auto"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-850/40">
              <h2 className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">{editingId ? 'Edit block' : 'Add a block'}</h2>
              <button
                type="button"
                onClick={closeModal}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -my-2 -mr-2 md:min-h-0 md:min-w-0 md:my-0 md:mr-0 p-1 rounded-md text-zinc-600 dark:text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors"
                title="Close modal"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSession} noValidate className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Type
                </label>
                <select
                  aria-label="Block type"
                  value={sessionType}
                  onChange={(e) => setSessionType(e.target.value as any)}
                  className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                >
                  <option value="lecture">Lecture</option>
                  <option value="lab">Lab</option>
                  <option value="study">Study</option>
                  <option value="review">Review</option>
                  <option value="exam">Exam</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Session Title
                </label>
                <input
                  type="text"
                  aria-required="true"
                  aria-invalid={titleMissing || undefined}
                  aria-describedby={titleMissing ? 'block-title-error' : undefined}
                  maxLength={LIMITS.blockTitle}
                  placeholder="e.g. Distributed Systems Lab"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (e.target.value.trim()) setTitleMissing(false);
                  }}
                  className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                />
                {titleMissing && (
                  <p id="block-title-error" role="alert" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                    Give it a title so you can find it later.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="block-course" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Course (optional)
                </label>
                <CoursePicker
                  id="block-course"
                  value={course}
                  onChange={setCourse}
                  maxLength={LIMITS.blockCourse}
                  className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-3 items-end">
                <div>
                  <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">Format</span>
                  <div role="group" aria-label="Class format" className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-700 p-0.5">
                    {(['physical', 'online'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={sessionMode === m}
                        onClick={() => setSessionMode(m)}
                        className={`min-h-[36px] px-3 rounded-md text-xs font-medium capitalize cursor-pointer ${
                          sessionMode === m ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label htmlFor="block-location" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    {sessionMode === 'online' ? 'Meeting link or platform (optional)' : 'Room or venue (optional)'}
                  </label>
                  <input
                    id="block-location"
                    type="text"
                    maxLength={LIMITS.blockLocation}
                    placeholder={sessionMode === 'online' ? 'https://meet.google.com/...' : 'e.g. LT 2 or Science Lab B'}
                    value={sessionLocation}
                    onChange={(e) => setSessionLocation(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {oneOff ? (
                  <div>
                    <label htmlFor="block-date" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Date
                    </label>
                    <input
                      id="block-date"
                      type="date"
                      aria-required="true"
                      aria-invalid={dateMissing || undefined}
                      aria-describedby="block-when-help"
                      value={date}
                      onChange={(e) => {
                        setDate(e.target.value);
                        if (e.target.value) setDateMissing(false);
                      }}
                      className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Day of Week
                    </label>
                    <select
                      aria-label="Day of the week"
                      aria-describedby="block-when-help"
                      value={dayOfWeek}
                      onChange={(e) => setDayOfWeek(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                    >
                      {DAYS.map((d, i) => (
                        <option key={d} value={(i + 1) % 7}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

              </div>
              <p id="block-when-help" className="-mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                {oneOff ? 'Exams and reviews happen once, on this date.' : 'Repeats every week.'}
              </p>
              {oneOff && dateMissing && (
                <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300">
                  Pick the date it happens on.
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    aria-label="Start time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    aria-label="End time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
                  />
                </div>
              </div>

              {timesInvalid && (
                <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300">
                  The end time must be after the start time.
                </p>
              )}
              {newClashes.length > 0 && (
                <p role="status" className="text-xs rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 px-3 py-2">
                  This clashes with {newClashes.map((c) => `${c.title} (${c.startTime}-${c.endTime})`).join(', ')}. You can still add it.
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-zinc-100 dark:border-zinc-800">
                {editingId && (
                  <button
                    type="button"
                    onClick={handleDeleteEditing}
                    className="mr-auto min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-md text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
                  >
                    Delete
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeModal}
                  className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] md:min-h-0 px-3.5 py-1.5 rounded-md text-xs font-medium text-white dark:text-zinc-900 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white/90 transition shadow-2xs"
                >
                  {editingId ? 'Save changes' : 'Add block'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
