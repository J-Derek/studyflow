import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, BookOpen, CalendarClock, ChevronDown, ChevronRight, Clock, GraduationCap, LayoutGrid, Link2, List, MoreHorizontal, NotebookPen, Paperclip, Pencil, Plus, Share2, Trash2, X, type LucideIcon } from 'lucide-react';
import { navigate } from '../lib/route';
import { courseFocusMinutes, formatFocusMinutes } from '../utils/focusCourses';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { courseKey, courseSummary, newCourseFromCode, unlistedCourses } from '../utils/courses';
import { exactTarget, gradeLabel, targetLabel, targetOptions, type GradingScale } from '../utils/gradingScale';
import { getDaysRemaining, plural } from '../utils/formatters';
import { kindOf, CLASS_TYPE_META } from '../utils/kinds';
import { LIMITS } from '../utils/limits';
import { safeHref } from '../utils/miniMarkdown';
import { readCoursesView, saveCoursesView, courseSectionPlan, type CoursesView, type CourseSectionKey } from '../utils/coursesView';
import { useIsPhone } from '../lib/useIsPhone';
import { KindBadge } from '../components/KindBadge';
import { confirmAction } from '../lib/confirm';
import { NoteDialog } from '../components/NoteDialog';
import { AssignmentModal } from '../components/AssignmentModal';
import { NoteAttachments } from '../components/NoteAttachments';
import { ShareCourseDialog } from '../components/ShareCourseDialog';
import { deleteFilesForNote } from '../lib/localFiles';
import { currentFilesOwnerKey, dropCachedNoteFiles, useFilesSummary } from '../lib/filesCache';
import { ResourceLinks } from '../components/ResourceLinks';
import { useResourceLinks } from '../utils/courseLinks';
import { ExamCountdownStrip } from '../components/ExamCountdownStrip';
import type { CourseGrade, Note, StudySession } from '../types';
import type { CourseSummary } from '../utils/courses';
import { AddCourseDialog, CourseGrades, GpaStrip } from './Grades';
import { SelectCheck, SelectionBar, SelectToggle } from '../components/BulkSelect';

/** Deleting a course never deletes its work or notes: they keep their course text and show under Other. */
const KEEPS_ITEMS = 'Its grades go with it. Its work, classes and notes stay, under Other.';

function deleteCourseBody(summary?: CourseSummary): string {
  if (!summary) return KEEPS_ITEMS;
  const deadlines = summary.pending.length + summary.done.length;
  const parts = [
    deadlines > 0 ? plural(deadlines, 'deadline') : '',
    summary.classes.length > 0 ? plural(summary.classes.length, 'class', 'classes') : '',
    summary.notes.length > 0 ? plural(summary.notes.length, 'note') : ''
  ].filter(Boolean);
  if (parts.length === 0) return KEEPS_ITEMS;
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  const total = deadlines + summary.classes.length + summary.notes.length;
  return `Its grades go with it. ${list} ${total === 1 ? 'stays' : 'stay'} under Other.`;
}

// Files are kept by the files Worker; without it (or before it is set up) there is nothing to show.
const FILES_ON = !!(import.meta.env.VITE_FILES_API_URL as string | undefined);
const COURSE_COLORS = ['#4F46E5', '#2563EB', '#0891B2', '#059669', '#D97706', '#DC2626', '#7C3AED', '#DB2777'];
const DISMISSED_UNLISTED_PREFIX = 'studyflow_dismissed_unlisted_v1:';

function readDismissedUnlisted(): Set<string> {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(DISMISSED_UNLISTED_PREFIX + currentFilesOwnerKey()) : null;
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as unknown;
    return Array.isArray(arr) ? new Set(arr.map((x) => String(x))) : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissedUnlisted(codes: Iterable<string>) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DISMISSED_UNLISTED_PREFIX + currentFilesOwnerKey(), JSON.stringify([...codes]));
    }
  } catch {
    /* ignore */
  }
}
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SURFACE = 'rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark';
const MUTED = 'text-zinc-600 dark:text-zinc-400';
const SECONDARY_BUTTON =
  'inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 text-xs font-medium text-zinc-800 dark:text-zinc-100 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800';

function useSummaries(courses: CourseGrade[]) {
  const { assignments, sessions, notes } = useStudyFlowStore();
  return useMemo(() => new Map(courses.map((c) => [c.id, courseSummary(c, { assignments, sessions, notes })])), [courses, assignments, sessions, notes]);
}

/** The grade so far, with its letter or class where the scale names one; null before anything is graded. */
function standingOf(pct: number | null, scale: GradingScale): string | null {
  if (pct === null) return null;
  return `${pct.toFixed(1)}%${scale === 'uk' || scale === 'ke' ? ` ${gradeLabel(scale, pct)}` : ''}`;
}

/** What is due, in one line: the count and the next deadline. */
const dueLine = (s: CourseSummary) =>
  s.pending.length === 0 ? 'Nothing due' : `${s.pending.length} to do${s.nextDeadline ? ` · next: ${s.nextDeadline.title}, ${getDaysRemaining(s.nextDeadline.dueDate).label}` : ''}`;

const ColorDot: React.FC<{ color: string; className?: string }> = ({ color, className = 'h-2.5 w-2.5' }) => (
  <span aria-hidden="true" className={`shrink-0 rounded-full ${className}`} style={{ backgroundColor: color }} />
);

const Standing: React.FC<{ text: string }> = ({ text }) => (
  <span className="shrink-0 px-2 py-0.5 rounded-md text-xs tabular-nums font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200">{text}</span>
);

/** One part of a course: foldable anytime, starting open when it has active items or collapsed when empty/unused. */
const Section: React.FC<{
  title: string;
  icon: LucideIcon;
  count?: number;
  summaryText?: string | null;
  action?: React.ReactNode;
  empty: string | false;
  defaultOpen?: boolean;
  forceOpen?: boolean;
  children?: React.ReactNode;
}> = ({ title, icon: Icon, count, summaryText, action, empty, defaultOpen = true, forceOpen, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => {
    if (forceOpen) setOpen(true);
  }, [forceOpen]);
  return (
    <section aria-label={title} className={`${SURFACE} px-4 ${open ? 'pb-4' : ''}`}>
      <div className="flex items-center justify-between gap-2 min-h-[56px]">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 text-left cursor-pointer"
        >
          <Icon className={`h-4 w-4 shrink-0 ${MUTED}`} aria-hidden="true" />
          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</span>
          {count !== undefined && count > 0 && <span className={`text-sm font-normal tabular-nums ${MUTED}`}>{count}</span>}
          {!open && summaryText && <span className={`font-normal text-xs truncate ${MUTED}`}>· {summaryText}</span>}
          {!open && !summaryText && empty && <span className={`font-normal text-xs truncate ${MUTED}`}>· {empty}</span>}
          <ChevronRight className={`ml-auto h-4 w-4 shrink-0 ${MUTED} motion-safe:transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
        </button>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {open && (empty ? <p className={`text-sm ${MUTED}`}>{empty}</p> : children)}
    </section>
  );
};

const EditCourseDialog: React.FC<{ course: CourseGrade; onClose: () => void }> = ({ course, onClose }) => {
  const renameCourse = useStudyFlowStore((s) => s.renameCourse);
  const scale = useStudyFlowStore((s) => s.user.gradingScale) ?? 'us4';
  const targets = targetOptions(scale);
  const isPreset = targets.some((o) => o.value === course.targetLetter);
  const [code, setCode] = useState(course.courseCode);
  const [name, setName] = useState(course.courseName);
  const [credits, setCredits] = useState(String(course.credits));
  const [target, setTarget] = useState(isPreset ? course.targetLetter : 'exact');
  const [exactPct, setExactPct] = useState(isPreset ? '' : course.targetLetter.replace(/%$/, ''));
  const [color, setColor] = useState(course.color || '#4F46E5');

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <form
        role="dialog"
        aria-modal="true"
        aria-label={`Edit ${course.courseCode}`}
        onSubmit={(e) => {
          e.preventDefault();
          if (!code.trim()) return;
          const exactVal = target === 'exact' ? exactTarget(exactPct) : null;
          if (target === 'exact' && !exactVal) return;
          renameCourse(course.id, {
            courseCode: code.trim().toUpperCase(),
            courseName: name.trim() || code.trim(),
            credits: Number(credits),
            targetLetter: target === 'exact' ? exactVal! : target,
            color
          });
          onClose();
        }}
        className={`w-full max-w-md p-5 space-y-4 ${SURFACE} shadow-xl max-h-[90dvh] overflow-y-auto`}
      >
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Edit course</h2>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          Renaming the code updates all linked tasks, notes, links and classes automatically.
        </p>
        <div className="space-y-3">
          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Course code
            <input
              type="text"
              required
              maxLength={LIMITS.courseCode}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-1 w-full min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 text-sm text-zinc-900 dark:text-zinc-100"
            />
          </label>
          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Course name
            <input
              type="text"
              maxLength={LIMITS.courseName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 text-sm text-zinc-900 dark:text-zinc-100"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Credits
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </label>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Target grade
              <select
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-surface-light dark:bg-zinc-900 px-2.5 text-sm text-zinc-900 dark:text-zinc-100"
              >
                {targets.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
                <option value="exact">Exact %</option>
              </select>
            </label>
          </div>
          {target === 'exact' && (
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Exact target (%)
              <input
                type="number"
                min={1}
                max={100}
                value={exactPct}
                onChange={(e) => setExactPct(e.target.value)}
                placeholder="e.g. 75"
                required
                className="mt-1 w-full min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </label>
          )}
          <div>
            <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">Color</span>
            <div className="flex flex-wrap gap-2">
              {COURSE_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Color ${swatch}`}
                  aria-pressed={color.toLowerCase() === swatch.toLowerCase()}
                  onClick={() => setColor(swatch)}
                  className={`h-8 w-8 rounded-full border-2 cursor-pointer transition-transform ${
                    color.toLowerCase() === swatch.toLowerCase() ? 'border-zinc-900 dark:border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>
            Cancel
          </button>
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer"
          >
            Save
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};

/** The rare course actions sit behind one button (Delete today; grading is edited under Grades), so the page stays calm. */
const CourseMenu: React.FC<{ course: CourseGrade; summary?: CourseSummary; onEdit: () => void; onDeleted: () => void }> = ({
  course,
  summary,
  onEdit,
  onDeleted
}) => {
  const deleteCourseGrade = useStudyFlowStore((s) => s.deleteCourseGrade);
  const [open, setOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        aria-label="Course options"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
      >
        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
      </button>
      {open && (
        <div className={`absolute right-0 top-full mt-1 z-20 min-w-[12rem] p-1 shadow-lg ${SURFACE}`}>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
            className="w-full flex items-center gap-2 min-h-[44px] px-3 rounded-md text-sm text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" /> Edit course
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setSharing(true);
            }}
            className="w-full flex items-center gap-2 min-h-[44px] px-3 rounded-md text-sm text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" /> Share course
          </button>
          <button
            type="button"
            aria-label={`Delete course ${course.courseCode}`}
            onClick={async () => {
              setOpen(false);
              if (await confirmAction({ title: `Delete ${course.courseCode}?`, body: deleteCourseBody(summary), confirmLabel: 'Delete course' })) {
                deleteFilesForNote(`course_${course.id}`).catch(() => undefined);
                dropCachedNoteFiles(`course_${course.id}`);
                deleteCourseGrade(course.id);
                onDeleted();
              }
            }}
            className="w-full flex items-center gap-2 min-h-[44px] px-3 rounded-md text-sm text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete course
          </button>
        </div>
      )}
      {sharing && createPortal(<ShareCourseDialog course={course} onClose={() => setSharing(false)} />, document.body)}
    </div>
  );
};

/** One note's files, with an instant 0ms cached file count badge even while folded. */
const NoteFiles: React.FC<{ note: Note }> = ({ note }) => {
  const [open, setOpen] = useState(false);
  const badge = useFilesSummary([note.id]);
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-2 min-h-[44px] py-2 text-left text-sm text-zinc-900 dark:text-zinc-100 cursor-pointer [overflow-wrap:anywhere]"
      >
        <Paperclip className={`h-4 w-4 shrink-0 ${MUTED}`} aria-hidden="true" />
        <span className="flex-1 min-w-0">{note.title}</span>
        {badge.label && (
          <span className="shrink-0 px-1.5 py-0.5 rounded text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
            {badge.label}
          </span>
        )}
        <ChevronDown className={`h-4 w-4 shrink-0 ${MUTED} motion-safe:transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="pb-3 pl-6 sf-enter">
          <NoteAttachments noteId={note.id} />
        </div>
      )}
    </li>
  );
};

/** One course on one screen: its standing at the top, then deadlines, notes, grades and classes, each with one action. Reading, writing, attaching and checking work all happen here. */
const CourseDetail: React.FC<{ course: CourseGrade; onBack: () => void }> = ({ course, onBack }) => {
  const summary = useSummaries([course]).get(course.id)!;
  const { notes, addNote, updateNote, deleteNote, addSession, updateSession, deleteSession, requestOpen, setActiveTab } = useStudyFlowStore();
  const focusMins = courseFocusMinutes(course.courseCode, course.courseName);
  const scale = useStudyFlowStore((s) => s.user.gradingScale) ?? 'us4';
  const [adding, setAdding] = useState(false);
  const [editingCourse, setEditingCourse] = useState(false);
  const [addingClass, setAddingClass] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [classDay, setClassDay] = useState(1);
  const [classStart, setClassStart] = useState('09:00');
  const [classEnd, setClassEnd] = useState('11:00');
  const [classType, setClassType] = useState<'lecture' | 'lab' | 'study'>('lecture');
  const [classMode, setClassMode] = useState<'physical' | 'online'>('physical');
  const [classLocation, setClassLocation] = useState('');
  const [noteOpen, setNoteOpen] = useState<{ id: string | null; read?: boolean } | null>(null);
  const openNote = noteOpen?.id ? notes.find((n) => n.id === noteOpen.id) ?? null : null;
  const noteDialogOpen = noteOpen !== null && (noteOpen.id === null || openNote !== null);
  const standing = standingOf(summary.gradePct, scale);
  const todayDay = new Date().getDay();
  const hasClassesToday = summary.classes.some((s) => s.dayOfWeek === todayDay);
  const hasGrades = course.assessments.length > 0;

  const courseFileId = `course_${course.id}`;
  const allFileIds = useMemo(() => [courseFileId, ...summary.notes.map((n) => n.id)], [courseFileId, summary.notes]);
  const courseFilesSummary = useFilesSummary(allFileIds);
  const courseLinks = useResourceLinks({ courseCode: course.courseCode });
  const filesVisible = true;
  const plan = courseSectionPlan({
    hasClassesToday,
    pendingCount: summary.pending.length,
    notesCount: summary.notes.length,
    filesVisible,
    filesHasItems: courseFilesSummary.total > 0 || (FILES_ON && summary.notes.length > 0),
    linksCount: courseLinks.length,
    hasGrades,
    classesCount: summary.classes.length
  });

  const startEditClass = (s: StudySession) => {
    setEditingClassId(s.id);
    setClassDay(s.dayOfWeek);
    setClassStart(s.startTime);
    setClassEnd(s.endTime);
    setClassType(s.type === 'lab' || s.type === 'study' ? s.type : 'lecture');
    setClassMode(s.mode === 'online' ? 'online' : 'physical');
    setClassLocation(s.location ?? '');
    setAddingClass(true);
  };

  const sections: Record<CourseSectionKey, React.ReactNode> = {
    deadlines: (
      <React.Fragment key="deadlines">
        <Section
          title="Deadlines"
          icon={CalendarClock}
          count={summary.pending.length}
          defaultOpen={plan.open.deadlines}
          empty={summary.pending.length === 0 && 'Nothing due.'}
          action={
            <button type="button" onClick={() => setAdding(true)} aria-label="Add deadline for this course" className={SECONDARY_BUTTON}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add deadline
            </button>
          }
        >
          <ul className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
            {summary.pending.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/assignments/${a.id}`)}
                  className="w-full flex items-center gap-2 py-2.5 min-h-[44px] text-left text-sm hover:underline underline-offset-2 cursor-pointer"
                >
                  <span className="flex-1 min-w-0 text-zinc-900 dark:text-zinc-100 [overflow-wrap:anywhere]">{a.title}</span>
                  {kindOf(a) !== 'assignment' && <KindBadge kind={kindOf(a)} />}
                  <span className={`tabular-nums text-xs shrink-0 ${MUTED}`}>{getDaysRemaining(a.dueDate).label}</span>
                  <ChevronRight className={`h-4 w-4 shrink-0 ${MUTED}`} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Section>
        {summary.done.length > 0 && <p className={`-mt-2 px-1 text-xs ${MUTED}`}>{summary.done.length} finished</p>}
      </React.Fragment>
    ),
    notes: (
      <Section
        key="notes"
        title="Notes"
        icon={NotebookPen}
        count={summary.notes.length}
        defaultOpen={plan.open.notes}
        empty={summary.notes.length === 0 && 'No notes yet.'}
        action={
          <button type="button" onClick={() => setNoteOpen({ id: null })} aria-label="New note for this course" className={SECONDARY_BUTTON}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> New note
          </button>
        }
      >
        <ul className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
          {summary.notes.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => setNoteOpen({ id: n.id })}
                className="w-full flex items-center gap-2 min-h-[44px] py-2 text-left text-sm text-zinc-900 dark:text-zinc-100 hover:underline underline-offset-2 cursor-pointer [overflow-wrap:anywhere]"
              >
                <NotebookPen className={`h-4 w-4 shrink-0 ${MUTED}`} aria-hidden="true" />
                <span className="flex-1 min-w-0">{n.title}</span>
                <ChevronRight className={`h-4 w-4 shrink-0 ${MUTED}`} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </Section>
    ),
    files: (
      <Section
        key="files"
        title="Files"
        icon={Paperclip}
        count={courseFilesSummary.total > 0 ? courseFilesSummary.total : undefined}
        summaryText={courseFilesSummary.label || 'PDFs, slides & docs'}
        defaultOpen={plan.open.files}
        empty={false}
      >
        <div className="space-y-3">
          <NoteAttachments noteId={courseFileId} />
          {summary.notes.length > 0 && (
            <ul className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 border-t border-zinc-200/70 dark:border-zinc-800/70 pt-2">
              {summary.notes.map((n) => (
                <NoteFiles key={n.id} note={n} />
              ))}
            </ul>
          )}
        </div>
      </Section>
    ),
    links: (
      <Section
        key="links"
        title="Links & videos"
        icon={Link2}
        count={courseLinks.length > 0 ? courseLinks.length : undefined}
        summaryText={courseLinks.length > 0 ? `${courseLinks.length} saved` : 'YouTube lectures & links'}
        defaultOpen={plan.open.links}
        empty={false}
      >
        <ResourceLinks scope={{ courseCode: course.courseCode }} />
      </Section>
    ),
    grades: (
      <Section
        key="grades"
        title="Grades"
        icon={GraduationCap}
        summaryText={standing ?? 'No scores yet'}
        defaultOpen={plan.open.grades}
        empty={false}
      >
        <CourseGrades course={course} />
      </Section>
    ),
    classes: (
      <Section
        key="classes"
        title="Classes"
        icon={Clock}
        count={summary.classes.length}
        defaultOpen={plan.open.classes}
        forceOpen={addingClass}
        empty={summary.classes.length === 0 && !addingClass && 'None in the timetable.'}
        action={
          <button
            type="button"
            onClick={() => {
              setEditingClassId(null);
              setClassLocation('');
              setAddingClass((v) => !v);
            }}
            aria-label="Add class time for this course"
            className={SECONDARY_BUTTON}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add class
          </button>
        }
      >
        {addingClass && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (editingClassId) {
                updateSession(editingClassId, {
                  dayOfWeek: classDay,
                  startTime: classStart,
                  endTime: classEnd,
                  type: classType,
                  mode: classMode,
                  location: classLocation.trim()
                });
              } else {
                addSession({
                  title: course.courseName ? `${course.courseCode} — ${course.courseName}` : course.courseCode,
                  course: course.courseCode,
                  dayOfWeek: classDay,
                  startTime: classStart,
                  endTime: classEnd,
                  type: classType,
                  mode: classMode,
                  ...(classLocation.trim() ? { location: classLocation.trim() } : {})
                });
              }
              setEditingClassId(null);
              setClassLocation('');
              setAddingClass(false);
            }}
            className="mb-3 flex flex-wrap items-end gap-2 rounded-lg border border-zinc-200/80 dark:border-zinc-800/80 p-3"
          >
            <label className="text-xs text-zinc-600 dark:text-zinc-400">
              Day
              <select
                value={classDay}
                onChange={(e) => setClassDay(Number(e.target.value))}
                className="mt-1 block min-h-[40px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 text-sm text-zinc-900 dark:text-zinc-100"
              >
                {DAY.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-zinc-600 dark:text-zinc-400">
              Start
              <input
                type="time"
                value={classStart}
                onChange={(e) => setClassStart(e.target.value)}
                required
                className="mt-1 block min-h-[40px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </label>
            <label className="text-xs text-zinc-600 dark:text-zinc-400">
              End
              <input
                type="time"
                value={classEnd}
                onChange={(e) => setClassEnd(e.target.value)}
                required
                className="mt-1 block min-h-[40px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </label>
            <label className="text-xs text-zinc-600 dark:text-zinc-400">
              Type
              <select
                value={classType}
                onChange={(e) => setClassType(e.target.value as 'lecture' | 'lab' | 'study')}
                className="mt-1 block min-h-[40px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 text-sm text-zinc-900 dark:text-zinc-100"
              >
                <option value="lecture">Lecture</option>
                <option value="lab">Lab</option>
                <option value="study">Study</option>
              </select>
            </label>
            <div className="text-xs text-zinc-600 dark:text-zinc-400">
              <span className="block mb-1">Format</span>
              <div role="group" aria-label="Class format" className="inline-flex rounded-md border border-zinc-300 dark:border-zinc-700 p-0.5">
                {(['physical', 'online'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={classMode === m}
                    onClick={() => setClassMode(m)}
                    className={`min-h-[34px] px-2.5 rounded text-xs font-medium capitalize cursor-pointer ${
                      classMode === m ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex-1 min-w-[10rem] text-xs text-zinc-600 dark:text-zinc-400">
              {classMode === 'online' ? 'Meeting link (optional)' : 'Room / venue (optional)'}
              <input
                type="text"
                maxLength={LIMITS.blockLocation}
                value={classLocation}
                onChange={(e) => setClassLocation(e.target.value)}
                placeholder={classMode === 'online' ? 'https://meet.google.com/...' : 'e.g. LT 2'}
                className="mt-1 block w-full min-h-[40px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </label>
            <button
              type="submit"
              className="min-h-[40px] px-3 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer"
            >
              {editingClassId ? 'Update' : 'Save'}
            </button>
            {editingClassId && (
              <button
                type="button"
                onClick={() => {
                  setEditingClassId(null);
                  setClassLocation('');
                  setAddingClass(false);
                }}
                className={SECONDARY_BUTTON}
              >
                Cancel
              </button>
            )}
          </form>
        )}
        <ul className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
          {summary.classes.map((s) => {
            const href = s.mode === 'online' && s.location ? safeHref(s.location) : null;
            return (
              <li key={s.id} className="flex items-center gap-1">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    requestOpen({ kind: 'class', id: s.id });
                    setActiveTab('calendar');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      requestOpen({ kind: 'class', id: s.id });
                      setActiveTab('calendar');
                    }
                  }}
                  className="flex-1 min-w-0 flex flex-wrap items-center gap-x-2 min-h-[44px] py-1.5 text-sm text-zinc-800 dark:text-zinc-200 hover:underline underline-offset-2 cursor-pointer"
                >
                  <span className="tabular-nums">
                    {DAY[s.dayOfWeek]}
                    {s.date ? ` ${s.date}` : ''} {s.startTime} - {s.endTime}
                  </span>
                  {s.dayOfWeek === todayDay && (
                    <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">Today</span>
                  )}
                  <span className={MUTED}>· {CLASS_TYPE_META[s.type]?.label ?? s.type}</span>
                  {s.mode === 'online' && <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">Online</span>}
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2"
                    >
                      Join
                    </a>
                  ) : s.location ? (
                    <span className={`text-xs ${MUTED}`}>· {s.location}</span>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => startEditClass(s)}
                  aria-label={`Edit class ${DAY[s.dayOfWeek]} ${s.startTime}`}
                  title={`Edit class ${DAY[s.dayOfWeek]} ${s.startTime}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (
                      await confirmAction({
                        title: `Remove ${DAY[s.dayOfWeek]} ${s.startTime} class?`,
                        body: 'It is removed from your timetable.',
                        confirmLabel: 'Remove class'
                      })
                    ) {
                      deleteSession(s.id);
                    }
                  }}
                  aria-label={`Remove class ${DAY[s.dayOfWeek]} ${s.startTime}`}
                  title={`Remove class ${DAY[s.dayOfWeek]} ${s.startTime}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </Section>
    )
  };
  return (
    <div data-testid="course-detail" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[44px] -ml-2 px-2 text-sm text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All courses
        </button>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setEditingCourse(true)} className={SECONDARY_BUTTON}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit</span>
          </button>
          <CourseMenu course={course} summary={summary} onEdit={() => setEditingCourse(true)} onDeleted={onBack} />
        </div>
      </div>

      {editingCourse && <EditCourseDialog course={course} onClose={() => setEditingCourse(false)} />}

      <div className={`${SURFACE} p-4 flex items-start justify-between gap-4`}>
        <div className="min-w-0 space-y-1">
          <h2 className="flex items-center gap-2.5 font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-50 [overflow-wrap:anywhere]">
            <ColorDot color={course.color} className="h-3 w-3" />
            <span>
              {course.courseCode} {course.courseName.toUpperCase() !== course.courseCode && <span className="font-normal text-zinc-700 dark:text-zinc-300">{course.courseName}</span>}
            </span>
          </h2>
          <p className={`text-sm tabular-nums ${MUTED}`}>
            {plural(course.credits, 'credit')} · target {targetLabel(scale, course.targetLetter)}
            {focusMins > 0 && ` · Focused ${formatFocusMinutes(focusMins)}`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <span className="block text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{standing ?? '—'}</span>
          <span className={`block text-xs ${MUTED}`}>{standing ? 'so far' : 'No grades yet'}</span>
        </div>
      </div>

      {plan.order.map((k) => sections[k])}

      <AssignmentModal isOpen={adding} onClose={() => setAdding(false)} initialCourse={course.courseCode} />
      {noteDialogOpen && (
        <NoteDialog
          key={`${noteOpen?.id ?? `new-${course.id}`}${noteOpen?.read ? '-read' : ''}`}
          note={openNote}
          defaultCourse={openNote ? undefined : course.courseCode}
          onClose={() => setNoteOpen(null)}
          onSave={(data, id) => {
            if (!id) return addNote(data);
            updateNote(id, data);
            return id;
          }}
          onDelete={async (n) => {
            // The Notes page offers Undo; there is none here, so ask first.
            if (!(await confirmAction({ title: 'Delete this note?', body: 'This cannot be undone.', confirmLabel: 'Delete note' }))) return;
            deleteFilesForNote(n.id).catch(() => undefined);
            deleteNote(n.id);
            setNoteOpen(null);
          }}
          onTogglePin={(n) => {
            updateNote(n.id, { pinned: !n.pinned }, { touch: false });
            setNoteOpen(null);
          }}
        />
      )}
    </div>
  );
};

/**
 * Courses: the GPA at the top, then each course as a row (List) or a card (Grid) with only what a student needs to decide: code and name,
 * what is due next, and the grade so far once something is graded. Courses with work to do come first. Tap one for the whole course.
 */
export const CoursesPage: React.FC = () => {
  const { grades, assignments, sessions, notes, addCourseGrade, deleteCourseGrade } = useStudyFlowStore();
  // null: not selecting. Otherwise the ticked course ids.
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const scale = useStudyFlowStore((s) => s.user.gradingScale) ?? 'us4';
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    if (!openId) return;
    window.history.pushState({ courseId: openId }, '');
    const onPop = () => setOpenId(null);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [openId]);
  const [adding, setAdding] = useState(false);
  const isPhone = useIsPhone();
  const [chosenView, setChosenView] = useState<CoursesView | null>(readCoursesView);
  const view: CoursesView = chosenView ?? (isPhone ? 'list' : 'grid');
  const setView = (v: CoursesView) => {
    setChosenView(v);
    saveCoursesView(v);
  };
  const summaries = useSummaries(grades);
  const open = grades.find((c) => c.id === openId) ?? null;
  // A course picked in the search palette opens here.
  const pendingOpen = useStudyFlowStore((s) => s.pendingOpen);
  const requestOpen = useStudyFlowStore((s) => s.requestOpen);
  useEffect(() => {
    if (pendingOpen?.kind !== 'course') return;
    setOpenId(pendingOpen.id);
    requestOpen(null);
  }, [pendingOpen, requestOpen]);

  const [dismissedUnlisted, setDismissedUnlisted] = useState<Set<string>>(readDismissedUnlisted);

  const unlisted = useMemo(
    () =>
      unlistedCourses(grades, [
        ...assignments.filter((a) => !a.sample).map((a) => a.course),
        ...sessions.filter((s) => !s.sample).map((s) => s.course),
        ...notes.map((n) => n.course)
      ]).filter((code) => !dismissedUnlisted.has(courseKey(code))),
    [grades, assignments, sessions, notes, dismissedUnlisted]
  );

  const chosen = selected ? grades.filter((c) => selected.has(c.id)) : [];
  const deleteChosen = async () => {
    const batch = chosen;
    const what = batch.length === grades.length && batch.length > 1 ? `all ${plural(batch.length, 'course')}` : plural(batch.length, 'course');
    if (!(await confirmAction({ title: `Delete ${what}?`, body: KEEPS_ITEMS, confirmLabel: `Delete ${plural(batch.length, 'course')}` }))) return;
    batch.forEach((c) => deleteCourseGrade(c.id));
    setSelected(null);
  };

  if (open) return <div className="space-y-6 animate-fade-in pb-16"><CourseDetail course={open} onBack={() => setOpenId(null)} /></div>;

  // Courses with work to do first, each group in the order the student added them.
  const rows = grades.map((c) => ({ course: c, s: summaries.get(c.id)! }));
  const ordered = [...rows.filter((r) => r.s.pending.length > 0), ...rows.filter((r) => r.s.pending.length === 0)];
  const grid = view === 'grid';

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="sr-only md:not-sr-only text-3xl md:text-4xl font-semibold text-zinc-900 dark:text-zinc-50 tracking-tight">Courses</h1>
        <div className="flex flex-1 md:flex-none flex-wrap items-center justify-end gap-2">
          {grades.length > 0 && !selected && (
            <>
              <SelectToggle onClick={() => setSelected(new Set())} />
              <div role="group" aria-label="Courses view" className={`flex items-center gap-0.5 p-0.5 ${SURFACE.replace('rounded-xl', 'rounded-lg')}`}>
                {(['list', 'grid'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={view === v}
                    aria-label={v === 'list' ? 'List' : 'Grid'}
                    title={v === 'list' ? 'List' : 'Grid'}
                    onClick={() => setView(v)}
                    className={`inline-flex items-center justify-center min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] rounded-md transition-colors cursor-pointer ${
                      view === v ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {v === 'list' ? <List className="h-4 w-4" aria-hidden="true" /> : <LayoutGrid className="h-4 w-4" aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </>
          )}
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white/90 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add course</span>
          </button>
        </div>
      </div>

      {selected && (
        <SelectionBar
          count={chosen.length}
          total={grades.length}
          onSelectAll={() => setSelected(new Set(grades.map((c) => c.id)))}
          onClearAll={() => setSelected(new Set())}
          onCancel={() => setSelected(null)}
          onDelete={deleteChosen}
        />
      )}

      <ExamCountdownStrip assignments={assignments} sessions={sessions} />

      {unlisted.length > 0 && (
        <div data-testid="unlisted-courses" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-zinc-700 dark:text-zinc-300">
          <p className="min-w-0 [overflow-wrap:anywhere]">Not courses yet: {unlisted.join(', ')}</p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                for (const code of unlisted) addCourseGrade(newCourseFromCode(code));
              }}
              className={SECONDARY_BUTTON}
            >
              Add these courses
            </button>
            <button
              type="button"
              aria-label="Dismiss unlisted courses"
              title="Dismiss unlisted courses"
              onClick={() => {
                const next = new Set(dismissedUnlisted);
                unlisted.forEach((code) => next.add(courseKey(code)));
                saveDismissedUnlisted(next);
                setDismissedUnlisted(next);
              }}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {grades.length > 0 ? (
        <>
          <GpaStrip />
          <ul
            data-testid="course-list"
            data-view={view}
            className={grid ? 'grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3' : `${SURFACE} divide-y divide-zinc-200/70 dark:divide-zinc-800/70 overflow-hidden`}
          >
            {ordered.map(({ course: c, s }) => {
              const standing = standingOf(s.gradePct, scale);
              return (
                <li key={c.id} className="relative rounded-xl">
                  {grid ? (
                    <button
                      type="button"
                      inert={!!selected}
                      onClick={() => setOpenId(c.id)}
                      data-course={c.courseCode}
                      className={`w-full h-full min-h-[44px] flex flex-col gap-3 p-4 text-left hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors cursor-pointer ${SURFACE}`}
                    >
                      <span className="flex items-start justify-between gap-2 w-full">
                        <span className="min-w-0 space-y-0.5">
                          <span className="flex items-center gap-2 text-base font-semibold text-zinc-900 dark:text-zinc-50 [overflow-wrap:anywhere]">
                            <ColorDot color={c.color} />
                            {c.courseCode}
                          </span>
                          {c.courseName.toUpperCase() !== c.courseCode && <span className={`block line-clamp-2 text-sm ${MUTED} [overflow-wrap:anywhere]`}>{c.courseName}</span>}
                        </span>
                        {standing && !selected && <Standing text={standing} />}
                      </span>
                      <span className="mt-auto w-full pt-3 border-t border-zinc-200/70 dark:border-zinc-800/70 text-xs text-zinc-700 dark:text-zinc-300 tabular-nums [overflow-wrap:anywhere]">
                        {dueLine(s)}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      inert={!!selected}
                      onClick={() => setOpenId(c.id)}
                      data-course={c.courseCode}
                      className="w-full min-h-[56px] flex items-center gap-3 px-4 py-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer focus-visible:outline-offset-[-2px]"
                    >
                      <ColorDot color={c.color} />
                      <span className="min-w-0 flex-1 space-y-0.5">
                        <span className="block line-clamp-2 text-sm font-semibold text-zinc-900 dark:text-zinc-50 [overflow-wrap:anywhere]">
                          {c.courseCode} {c.courseName.toUpperCase() !== c.courseCode && <span className={`font-normal ${MUTED}`}>{c.courseName}</span>}
                        </span>
                        <span className="block text-xs text-zinc-700 dark:text-zinc-300 tabular-nums [overflow-wrap:anywhere]">{dueLine(s)}</span>
                      </span>
                      {!selected && (
                        <>
                          {standing && <Standing text={standing} />}
                          <ChevronRight className={`h-4 w-4 shrink-0 ${MUTED}`} aria-hidden="true" />
                        </>
                      )}
                    </button>
                  )}
                  {selected && (
                    <SelectCheck
                      label={`Select course ${c.courseCode}`}
                      checked={selected.has(c.id)}
                      onChange={() =>
                        setSelected((prev) => {
                          const next = new Set(prev);
                          if (next.has(c.id)) next.delete(c.id);
                          else next.add(c.id);
                          return next;
                        })
                      }
                      corner="right"
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <div className="p-8 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-surface-light dark:bg-surface-dark text-center space-y-3">
          <BookOpen className={`h-8 w-8 mx-auto ${MUTED}`} aria-hidden="true" />
          <h2 className="text-sm font-medium text-zinc-800 dark:text-zinc-200">No courses yet</h2>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium hover:bg-zinc-800 dark:hover:bg-white/90 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add your first course</span>
          </button>
        </div>
      )}

      <AddCourseDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  );
};
