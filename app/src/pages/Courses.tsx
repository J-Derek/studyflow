import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Clock, NotebookPen, Plus, Trash2 } from 'lucide-react';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { courseSummary, newCourseFromCode, unlistedCourses } from '../utils/courses';
import { gradeLabel, targetLabel } from '../utils/gradingScale';
import { getDaysRemaining, plural } from '../utils/formatters';
import { kindOf, CLASS_TYPE_META } from '../utils/kinds';
import { KindBadge } from '../components/KindBadge';
import { confirmAction } from '../lib/confirm';
import { NoteDialog } from '../components/NoteDialog';
import { deleteFilesForNote } from '../lib/localFiles';
import type { CourseGrade } from '../types';
import { AddCourseDialog, CourseGrades, GpaStrip } from './Grades';
import { SelectCheck, SelectionBar, SelectToggle } from '../components/BulkSelect';
import { DANGER_BUTTON } from '../utils/dangerStyles';

/** Deleting a course never deletes its work or notes: they keep their course text and show under Other. */
const KEEPS_ITEMS = 'Its grades go with it. Its work, classes and notes stay, under Other.';

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function useSummaries(courses: CourseGrade[]) {
  const { assignments, sessions, notes } = useStudyFlowStore();
  return useMemo(() => new Map(courses.map((c) => [c.id, courseSummary(c, { assignments, sessions, notes })])), [courses, assignments, sessions, notes]);
}

/** Everything for one course on one screen: work to do, its grades, its classes and its notes. Empty classes and notes are one line each. */
const CourseDetail: React.FC<{ course: CourseGrade; onBack: () => void }> = ({ course, onBack }) => {
  const summary = useSummaries([course]).get(course.id)!;
  const { notes, addNote, updateNote, deleteNote, deleteCourseGrade } = useStudyFlowStore();
  const scale = useStudyFlowStore((s) => s.user.gradingScale) ?? 'us4';
  // null: closed. { id: null }: new note for this course. { id }: reading or editing that note.
  const [noteOpen, setNoteOpen] = useState<{ id: string | null } | null>(null);
  const openNote = noteOpen?.id ? notes.find((n) => n.id === noteOpen.id) ?? null : null;
  const noteDialogOpen = noteOpen !== null && (noteOpen.id === null || openNote !== null);
  return (
    <div data-testid="course-detail" className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 min-h-[44px] -ml-2 px-2 text-sm text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All courses
      </button>
      <div>
        <h2 className="font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-50 [overflow-wrap:anywhere]">
          {course.courseCode} {course.courseName.toUpperCase() !== course.courseCode && <span className="font-normal text-zinc-700 dark:text-zinc-300">{course.courseName}</span>}
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 tabular-nums">
          {plural(course.credits, 'credit')} · target {targetLabel(scale, course.targetLetter)} · {summary.gradePct === null ? 'no grades yet' : `${summary.gradePct.toFixed(1)}% so far${scale === 'uk' || scale === 'ke' ? `, ${gradeLabel(scale, summary.gradePct)}` : ''}`}
        </p>
      </div>

      <section aria-label="Work still to do" className="space-y-2">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">To do ({summary.pending.length})</h3>
        {summary.pending.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Nothing to do for this course. Add exams, tests and readings from Today or Assignments.</p>
        ) : (
          <ul className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark">
            {summary.pending.map((a) => (
              <li key={a.id} className="flex items-center gap-2 px-3 py-2.5 min-h-[44px] text-sm">
                <span className="flex-1 min-w-0 text-zinc-900 dark:text-zinc-100 [overflow-wrap:anywhere]">{a.title}</span>
                {kindOf(a) !== 'assignment' && <KindBadge kind={kindOf(a)} />}
                <span className="tabular-nums text-xs text-zinc-600 dark:text-zinc-400 shrink-0">{getDaysRemaining(a.dueDate).label}</span>
              </li>
            ))}
          </ul>
        )}
        {summary.done.length > 0 && <p className="text-xs text-zinc-600 dark:text-zinc-400">{summary.done.length} finished.</p>}
      </section>

      <section aria-label="Grades" className="space-y-2">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Grades</h3>
        <CourseGrades course={course} />
      </section>

      {summary.classes.length === 0 ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Classes: none in the timetable for this course.</p>
      ) : (
        <section aria-label="Classes" className="space-y-2">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Classes ({summary.classes.length})</h3>
          <ul className="space-y-1">
            {summary.classes.map((s) => (
              <li key={s.id} className="flex items-center gap-2 text-sm text-zinc-800 dark:text-zinc-200">
                <Clock className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400" aria-hidden="true" />
                <span className="tabular-nums">{DAY[s.dayOfWeek]}{s.date ? ` ${s.date}` : ''} {s.startTime} - {s.endTime}</span>
                <span className="text-zinc-600 dark:text-zinc-400">· {CLASS_TYPE_META[s.type]?.label ?? s.type}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Notes" className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Notes ({summary.notes.length})</h3>
          <button
            type="button"
            onClick={() => setNoteOpen({ id: null })}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 text-xs font-medium text-zinc-800 dark:text-zinc-100 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New note for this course</span>
          </button>
        </div>
        {summary.notes.length === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">No notes filed under this course yet.</p>
        ) : (
          <ul className="space-y-1">
            {summary.notes.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => setNoteOpen({ id: n.id })}
                  className="inline-flex items-center gap-2 min-h-[44px] text-sm text-blue-700 dark:text-blue-300 underline underline-offset-2 cursor-pointer text-left [overflow-wrap:anywhere]"
                >
                  <NotebookPen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {n.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80">
        <button
          type="button"
          onClick={async () => {
            if (await confirmAction({ title: `Delete ${course.courseCode}?`, body: KEEPS_ITEMS, confirmLabel: 'Delete course' })) {
              deleteCourseGrade(course.id);
              onBack();
            }
          }}
          aria-label={`Delete course ${course.courseCode}`}
          className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg text-sm font-medium cursor-pointer ${DANGER_BUTTON}`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete course
        </button>
      </div>

      {noteDialogOpen && (
        <NoteDialog
          key={noteOpen?.id ?? `new-${course.id}`}
          note={openNote}
          defaultCourse={openNote ? undefined : course.courseCode}
          onClose={() => setNoteOpen(null)}
          onSave={(data, keepOpen) => {
            if (openNote) updateNote(openNote.id, data);
            else addNote(data);
            if (!keepOpen) setNoteOpen(null);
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
 * Courses: the GPA at the top, then one compact row per course (what is to do, the next deadline, the grade so far). Tap a row for the
 * whole course, including its grades. Courses that need work are listed first when there is a mix.
 */
export const CoursesPage: React.FC = () => {
  const { grades, assignments, sessions, notes, addCourseGrade, deleteCourseGrade } = useStudyFlowStore();
  // null: not selecting. Otherwise the ticked course ids.
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const scale = useStudyFlowStore((s) => s.user.gradingScale) ?? 'us4';
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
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

  const unlisted = useMemo(
    () => unlistedCourses(grades, [...assignments.map((a) => a.course), ...sessions.map((s) => s.course), ...notes.map((n) => n.course)]),
    [grades, assignments, sessions, notes]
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

  const rows = grades.map((c) => ({ course: c, s: summaries.get(c.id)! }));
  const needsWork = rows.filter((r) => r.s.pending.length > 0);
  const upToDate = rows.filter((r) => r.s.pending.length === 0);
  const grouped = needsWork.length > 0 && upToDate.length > 0;

  const renderGroup = (heading: string, items: typeof rows) => (
    <div className="space-y-2">
      {grouped && <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">{heading}</h2>}
      <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
        {items.map(({ course: c, s }) => (
          <li key={c.id} className="relative rounded-xl">
            <button
              type="button"
              inert={!!selected}
              onClick={() => setOpenId(c.id)}
              data-course={c.courseCode}
              className="w-full min-h-[44px] flex items-center gap-3 text-left p-3.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors cursor-pointer"
            >
              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="line-clamp-2 text-sm font-semibold text-zinc-900 dark:text-zinc-50 [overflow-wrap:anywhere]">
                  {c.courseCode} {c.courseName.toUpperCase() !== c.courseCode && <span className="font-normal text-zinc-600 dark:text-zinc-400">{c.courseName}</span>}
                </span>
                <span className="block text-xs text-zinc-700 dark:text-zinc-300 tabular-nums [overflow-wrap:anywhere]">
                  {s.pending.length === 0 ? 'Nothing to do' : `${s.pending.length} to do`}
                  {s.nextDeadline ? ` · next: ${s.nextDeadline.title}, ${getDaysRemaining(s.nextDeadline.dueDate).label}` : ''}
                </span>
              </span>
              <span className="shrink-0 px-2 py-0.5 rounded text-xs tabular-nums font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700">
                {s.gradePct === null ? 'No grades yet' : `${s.gradePct.toFixed(1)}%${scale === 'uk' || scale === 'ke' ? ` ${gradeLabel(scale, s.gradePct)}` : ''}`}
              </span>
            </button>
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
        ))}
      </ul>
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h1 className="sr-only md:not-sr-only text-3xl md:text-4xl font-semibold text-zinc-900 dark:text-zinc-50 tracking-tight">Courses</h1>
          <p className="hidden md:block text-sm text-zinc-600 dark:text-zinc-400">Each course with its work, its grades, classes and notes.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
        {grades.length > 0 && !selected && <SelectToggle onClick={() => setSelected(new Set())} />}
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="min-h-[44px] shrink-0 flex items-center gap-1.5 px-3 rounded-md bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white/90 text-white dark:text-zinc-900 text-xs font-medium shadow-2xs transition-transform active:scale-95"
        >
          <Plus className="h-3 w-3" aria-hidden="true" />
          <span>Add course</span>
        </button>
        </div>
      </div>

      {selected && (
        <SelectionBar
          count={chosen.length}
          total={grades.length}
          onSelectAll={() => setSelected(new Set(grades.map((c) => c.id)))}
          onCancel={() => setSelected(null)}
          onDelete={deleteChosen}
        />
      )}

      {unlisted.length > 0 && (
        <div data-testid="unlisted-courses" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-zinc-700 dark:text-zinc-300">
          <p className="min-w-0 [overflow-wrap:anywhere]">Not courses yet: {unlisted.join(', ')}.</p>
          <button
            type="button"
            onClick={() => {
              // Each one becomes a course named by its code, with the same starting set-up as Add course (rename it later in the course list).
              for (const code of unlisted) addCourseGrade(newCourseFromCode(code));
            }}
            className="min-h-[44px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 text-xs font-medium text-zinc-800 dark:text-zinc-100 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            Add these courses
          </button>
        </div>
      )}

      {grades.length > 0 ? (
        <>
          <GpaStrip />
          <div data-testid="course-list" className="space-y-5">
            {needsWork.length > 0 && renderGroup('Needs attention', needsWork)}
            {upToDate.length > 0 && renderGroup('Up to date', upToDate)}
          </div>
        </>
      ) : (
        <div className="p-8 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-surface-light dark:bg-surface-dark text-center">
          <BookOpen className="h-8 w-8 text-zinc-600 dark:text-zinc-400 mx-auto mb-2" aria-hidden="true" />
          <h2 className="text-xs font-medium text-zinc-800 dark:text-zinc-200">No courses yet</h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-sm mx-auto mt-0.5">
            Add your classes and course grade weights to calculate your cumulative GPA and simulate target final exam scores.
          </p>
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="px-3.5 py-1.5 min-h-[44px] rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-white/90 transition shadow-2xs cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add your first course</span>
            </button>
          </div>
        </div>
      )}

      <AddCourseDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  );
};
