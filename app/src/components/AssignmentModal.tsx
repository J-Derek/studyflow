import { useDialog } from '../lib/useDialog';
import { SheetHandle } from './SheetHandle';
import { CoursePicker } from './CoursePicker';
import { KindPicker } from './KindPicker';
import { kindOf } from '../utils/kinds';
import { RepeatToggle } from './RepeatToggle';
import { progressInfo } from '../utils/progress';
import React, { useId, useState } from 'react';
import { X, Calendar, Clock, BookOpen, AlertCircle } from 'lucide-react';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { dayOfWeekOf } from '../utils/calendarMonth';
import type { Priority, Assignment, AssignmentKind, Repeat } from '../types';

/** The status a student picks for an unfinished item without a checklist. Done is the circle on the list (it celebrates). */
type OpenStatus = 'pending' | 'in_progress';
const OPEN_STATUSES: { value: OpenStatus; label: string }[] = [
  { value: 'pending', label: 'Not started' },
  { value: 'in_progress', label: 'In progress' }
];
import { DATE_MAX, DATE_MIN, LIMITS, isDateInRange, localDateISO } from '../utils/limits';

interface AssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  assignmentToEdit?: Assignment | null;
  /** For a new item: the due date to start with (for example the day tapped on the calendar). */
  initialDueDate?: string;
  /** For a new item: the title to start with (for example what the student searched for and did not find). */
  initialTitle?: string;
  /** For a new item: the course to start with (for example the course page it was added from). */
  initialCourse?: string;
}

function addOneHour(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0) + 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export const AssignmentModal: React.FC<AssignmentModalProps> = ({ isOpen, onClose, assignmentToEdit, initialDueDate, initialTitle, initialCourse }) => {
  const { addAssignment, updateAssignment, addSession } = useStudyFlowStore();

  const [title, setTitle] = useState('');
  const [course, setCourse] = useState('');
  const [titleMissing, setTitleMissing] = useState(false);
  const [dueDate, setDueDate] = useState(localDateISO());
  const [dueTime, setDueTime] = useState('23:59');
  const [priority, setPriority] = useState<Priority>('medium');
  const [status, setStatus] = useState<OpenStatus>('pending');
  const statusName = useId();
  const [kind, setKind] = useState<AssignmentKind>('assignment');
  const [repeat, setRepeat] = useState<Repeat | undefined>(undefined);
  const [addToTimetable, setAddToTimetable] = useState(true);

  React.useEffect(() => {
    setTitleMissing(false);
    if (assignmentToEdit) {
      setTitle(assignmentToEdit.title);
      setCourse(assignmentToEdit.course);
      setDueDate(assignmentToEdit.dueDate);
      setDueTime(assignmentToEdit.dueTime || '23:59');
      setPriority(assignmentToEdit.priority);
      setStatus(assignmentToEdit.status === 'in_progress' ? 'in_progress' : 'pending');
      setKind(kindOf(assignmentToEdit));
      setRepeat(assignmentToEdit.repeat);
    } else {
      setTitle(initialTitle ?? '');
      setCourse(initialCourse ?? '');
      setDueDate(initialDueDate && isDateInRange(initialDueDate) ? initialDueDate : localDateISO());
      setDueTime('23:59');
      setPriority('medium');
      setStatus('pending');
      setKind('assignment');
      setRepeat(undefined);
    }
  }, [assignmentToEdit, isOpen, initialDueDate, initialTitle, initialCourse]);

  const dialogRef = useDialog(isOpen, onClose);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setTitleMissing(true);
      return;
    }
    if (!isDateInRange(dueDate)) return;

    if (assignmentToEdit) {
      const hasChecklist = (assignmentToEdit.subtasks?.length ?? 0) > 0;
      const isDone = assignmentToEdit.status === 'completed';
      updateAssignment(assignmentToEdit.id, {
        title: title.trim(),
        course: course.trim() || 'General',
        dueDate,
        dueTime,
        priority,
        kind,
        repeat,
        // Notes live on the assignment's own page; this dialog leaves them as they are.
        // With a checklist the ticks decide progress. Without one the dialog sends the simple status (the store sets the progress that goes
        // with it); a finished item stays finished until its circle on the list is un-ticked.
        ...(hasChecklist || isDone ? {} : { status })
      });
    } else {
      addAssignment({
        title: title.trim(),
        course: course.trim() || 'General',
        dueDate,
        dueTime,
        priority,
        kind,
        ...(repeat ? { repeat } : {}),
        status: 'pending',
        progress: 0
      });
      if (addToTimetable && (kind === 'exam' || kind === 'test')) {
        const start = dueTime || '09:00';
        addSession({
          title: title.trim(),
          course: course.trim() || 'General',
          dayOfWeek: dayOfWeekOf(dueDate),
          date: dueDate,
          startTime: start,
          endTime: addOneHour(start),
          type: kind === 'exam' ? 'exam' : 'review',
          mode: 'physical'
        });
      }
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fade-in motion-reduce:animate-none">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="assignment-modal-title"
        className="bg-surface-light dark:bg-surface-dark rounded-xl w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-2xl border border-zinc-200 dark:border-zinc-800 transition-colors"
      >
        <SheetHandle containerRef={dialogRef} onDismiss={onClose} />
        {/* Header */}
        <div className="flex items-center justify-between px-5 pb-3.5 pt-1 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <h2 id="assignment-modal-title" className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
              {assignmentToEdit ? 'Edit task' : 'New task'}
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">Add the title, course and due date</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -my-2 -mr-2 md:min-h-0 md:min-w-0 md:my-0 md:mr-0 p-2 rounded text-zinc-600 dark:text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="p-5 space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Task title
            </label>
            <input
              type="text"
              aria-required="true"
              aria-invalid={titleMissing || undefined}
              aria-describedby={titleMissing ? 'assignment-title-error' : undefined}
              maxLength={LIMITS.assignmentTitle}
              placeholder="e.g. Problem Set 2"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (e.target.value.trim()) setTitleMissing(false);
              }}
              className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
            />
            {titleMissing && (
              <p id="assignment-title-error" role="alert" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                Give it a title so you can find it later.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="assignment-course" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1 flex items-center gap-1.5">
              <BookOpen className="h-3 w-3 text-zinc-600 dark:text-zinc-400" /> Course (optional)
            </label>
            <CoursePicker id="assignment-course" value={course} onChange={setCourse} maxLength={LIMITS.assignmentCourse} className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1 flex items-center gap-1.5">
                <Calendar className="h-3 w-3 text-zinc-600 dark:text-zinc-400" /> Due Date
              </label>
              <input
                type="date"
                aria-label="Due date"
                required
                min={DATE_MIN}
                max={DATE_MAX}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1 flex items-center gap-1.5">
                <Clock className="h-3 w-3 text-zinc-600 dark:text-zinc-400" /> Due Time
              </label>
              <input
                type="time"
                aria-label="Due time (optional)"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1 flex items-center gap-1.5">
              <AlertCircle className="h-3 w-3 text-zinc-600 dark:text-zinc-400" /> Priority
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as Priority[]).map((p) => {
                const isSelected = priority === p;
                return (
                  <button
                    type="button"
                    key={p}
                    onClick={() => setPriority(p)}
                    className={`min-h-[44px] md:min-h-0 py-1.5 rounded-md text-xs tabular-nums capitalize border transition-colors ${
                      isSelected
                        ? p === 'high'
                          ? 'bg-rose-50 dark:bg-rose-950/80 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold'
                          : p === 'medium'
                          ? 'bg-amber-50 dark:bg-amber-950/80 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-semibold'
                          : 'bg-emerald-50 dark:bg-emerald-950/80 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          <KindPicker value={kind} onChange={setKind} />

          {!assignmentToEdit && (kind === 'exam' || kind === 'test') && (
            <label className="flex items-center gap-2 min-h-[44px] md:min-h-0 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={addToTimetable}
                onChange={(e) => setAddToTimetable(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700 text-blue-600 cursor-pointer"
              />
              <span>Also add to Timetable</span>
            </label>
          )}

          <RepeatToggle value={repeat} onChange={setRepeat} />

          {assignmentToEdit && (assignmentToEdit.subtasks?.length ?? 0) > 0 && (
            <div data-testid="checklist-progress" className="rounded-lg bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-xs text-zinc-700 dark:text-zinc-300">
              <p className="font-medium tabular-nums">Progress {progressInfo(assignmentToEdit).progress}%</p>
              <p className="text-zinc-600 dark:text-zinc-400">{progressInfo(assignmentToEdit).note}. Tick items on the Tasks page to change it.</p>
            </div>
          )}

          {assignmentToEdit && (assignmentToEdit.subtasks?.length ?? 0) === 0 && assignmentToEdit.status === 'completed' && (
            <p data-testid="item-done" className="rounded-lg bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-xs text-zinc-700 dark:text-zinc-300">
              Done. To reopen it, tap its circle on the list.
            </p>
          )}

          {assignmentToEdit && (assignmentToEdit.subtasks?.length ?? 0) === 0 && assignmentToEdit.status !== 'completed' && (
            <div>
              <p id={`${statusName}-label`} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Status
              </p>
              <div role="radiogroup" aria-labelledby={`${statusName}-label`} className="flex flex-wrap gap-1.5">
                {OPEN_STATUSES.map((s) => (
                  <label
                    key={s.value}
                    className="inline-flex items-center justify-center min-h-[44px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800 has-[:checked]:bg-zinc-900 has-[:checked]:text-white has-[:checked]:border-zinc-900 dark:has-[:checked]:bg-zinc-100 dark:has-[:checked]:text-zinc-900 dark:has-[:checked]:border-zinc-100 focus-within:ring-2 focus-within:ring-blue-500"
                  >
                    <input type="radio" name={statusName} value={s.value} checked={status === s.value} onChange={() => setStatus(s.value)} className="sr-only" />
                    {s.label}
                  </label>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                Tick its circle on the list when it is done. Add a checklist on the Tasks page and progress is worked out from the ticks.
              </p>
            </div>
          )}

          {/* Modal Actions */}
          <div className="pt-2.5 flex items-center justify-end gap-2 border-t border-zinc-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-md text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] md:min-h-0 px-3.5 py-1.5 rounded-md text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 transition shadow-2xs"
            >
              {assignmentToEdit ? 'Save changes' : 'Add task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
