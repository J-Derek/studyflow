import React, { useState, useMemo, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  CheckCircle2, 
  Circle, 
  FileText,
  Paperclip,
  Trash2,
  Edit3,
  CheckSquare
} from 'lucide-react';
import { summarizeCachedFiles, subscribeFilesCache, warmNoteFiles } from '../lib/filesCache';
import { EmptyIllustration } from '../components/EmptyIllustration';
import { ActionMenu } from '../components/ActionMenu';
import { useLongPress } from '../lib/useLongPress';
import { useStudyFlowStore } from '../store/studyFlowStore';
import type { Assignment, Subtask } from '../types';
import { getDaysRemaining, plural } from '../utils/formatters';
import { LIMITS } from '../utils/limits';
import { AssignmentModal } from '../components/AssignmentModal';
import { AssignmentDetail } from '../components/AssignmentDetail';
import { assignmentIdFromPath, assignmentPath, navigate, usePath } from '../lib/route';
import { notesPreview } from '../utils/notesPreview';
import { KindBadge } from '../components/KindBadge';
import { celebrate } from '../components/CelebrateBurst';
import { kindOf } from '../utils/kinds';
import { progressInfo } from '../utils/progress';
import { orderAssignmentsList } from '../utils/assignmentOrder';
import { DANGER_ICON } from '../utils/dangerStyles';
import { confirmAction } from '../lib/confirm';
import { SelectCheck, SelectionBar, SelectToggle } from '../components/BulkSelect';
import { groupByCourse } from '../utils/courses';

/** Anything on a card that does its own job when clicked; a click there must not also open the card's details. */
const OWN_CONTROLS = 'button, a, input, label, select, textarea, details, [role="menu"]';

const LongPressRow: React.FC<{
  enabled: boolean;
  onLongPress: () => void;
  onClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  inert?: boolean;
  ariaLabel: string;
  className: string;
  children: React.ReactNode;
}> = ({ enabled, onLongPress, onClick, onKeyDown, inert, ariaLabel, className, children }) => {
  const { handlers, consumeLongPress } = useLongPress(onLongPress, enabled, OWN_CONTROLS);
  return (
    <div
      inert={inert}
      role="group"
      aria-label={ariaLabel}
      tabIndex={0}
      {...handlers}
      onClick={(e) => {
        if (consumeLongPress()) return;
        onClick(e);
      }}
      onKeyDown={onKeyDown}
      className={className}
    >
      {children}
    </div>
  );
};

export const AssignmentsPage: React.FC = () => {
  const { assignments, drafts, grades, toggleAssignmentComplete, updateAssignment, deleteAssignment, restoreAssignment, toggleSubtask, addSubtask } = useStudyFlowStore();
  // /assignments/<id> shows that assignment's own page; the list keeps its search and filters for the way back.
  const openId = assignmentIdFromPath(usePath());
  // The last deleted assignment (or the last batch deleted together) stays recoverable for a few seconds, with one Undo.
  const [justDeleted, setJustDeleted] = useState<Assignment[]>([]);
  // The last batch marked done together, as it was before, for the same one Undo.
  const [justDone, setJustDone] = useState<Assignment[]>([]);
  // null: not selecting. Otherwise the ids ticked for deleting together.
  const [selected, setSelected] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (justDeleted.length === 0) return;
    const t = window.setTimeout(() => setJustDeleted([]), 8000);
    return () => window.clearTimeout(t);
  }, [justDeleted]);
  useEffect(() => {
    if (justDone.length === 0) return;
    const t = window.setTimeout(() => setJustDone([]), 8000);
    return () => window.clearTimeout(t);
  }, [justDone]);
  const [newSubtaskInputs, setNewSubtaskInputs] = useState<Record<string, string>>({});
  const [addingFor, setAddingFor] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  // A search that found nothing can become a new assignment with that title.
  const [newTitle, setNewTitle] = useState<string | undefined>(undefined);

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 8;
  const [, setFilesTick] = useState(0);
  useEffect(() => {
    warmNoteFiles(assignments.map((a) => `asg_${a.id}`));
    return subscribeFilesCache(() => setFilesTick((n) => n + 1));
  }, [assignments]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCourse, selectedPriority, selectedStatus]);

  // Extract unique courses
  const courses = useMemo(() => {
    const list = Array.from(new Set(assignments.map((a) => a.course)));
    return list;
  }, [assignments]);

  // Each assignment's notes, for the card preview and for search.
  const notesById = useMemo(() => new Map(drafts.map((d) => [d.id, d.body])), [drafts]);

  // Filter assignments, then order them: unfinished first (overdue, then by date, priority and time), finished last.
  const filteredAssignments = useMemo(() => {
    return orderAssignmentsList(assignments.filter((a) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        a.title.toLowerCase().includes(q) ||
        a.course.toLowerCase().includes(q) ||
        (a.notes ?? '').toLowerCase().includes(q) ||
        (notesById.get(a.id) ?? '').toLowerCase().includes(q);

      const matchesCourse = selectedCourse === 'all' || a.course === selectedCourse;
      const matchesPriority = selectedPriority === 'all' || a.priority === selectedPriority;
      const matchesStatus =
        selectedStatus === 'all'
          ? true
          : selectedStatus === 'completed'
          ? a.status === 'completed'
          : a.status !== 'completed';

      return matchesSearch && matchesCourse && matchesPriority && matchesStatus;
    }));
  }, [assignments, notesById, searchQuery, selectedCourse, selectedPriority, selectedStatus]);

  // Under their course, in the order of the course list (most urgent first within each); no course, or one not in the list, under Other.
  // Headings show once there is a course to tell apart, and again at the top of each page.
  const { listed, groupOf, showHeadings } = useMemo(() => {
    const groups = groupByCourse(filteredAssignments, grades);
    return {
      listed: groups.flatMap((g) => g.items),
      groupOf: new Map(groups.flatMap((g) => g.items.map((a) => [a.id, g.label] as const))),
      showHeadings: groups.some((g) => g.key !== 'other')
    };
  }, [filteredAssignments, grades]);
  const totalPages = Math.max(1, Math.ceil(listed.length / ITEMS_PER_PAGE));
  const paginatedAssignments = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return listed.slice(start, start + ITEMS_PER_PAGE);
  }, [listed, currentPage]);

  const handleEdit = (asg: Assignment) => {
    setEditingAssignment(asg);
    setModalOpen(true);
  };

  const openPage = (asg: Assignment) => navigate(assignmentPath(asg.id));

  // Only ticked assignments the filters still show count (Select all takes every page of them).
  const chosen = selected ? filteredAssignments.filter((a) => selected.has(a.id)) : [];
  const toggleSelected = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const deleteChosen = async () => {
    const batch = chosen;
    const many = plural(batch.length, 'task');
    if (!(await confirmAction({ title: `Delete ${many}?`, body: 'Their notes and checklists go too. You can undo this for a few seconds.', confirmLabel: `Delete ${many}` }))) return;
    batch.forEach((a) => deleteAssignment(a.id));
    setJustDone([]);
    setJustDeleted(batch);
    setSelected(null);
  };
  // Marking done is undone in one tap (no question first); ones already done are left as they are. The Undo bar says what happened
  // (no celebration on top of it, which would cover it).
  const markChosenDone = () => {
    const batch = chosen.filter((a) => a.status !== 'completed');
    batch.forEach((a) => toggleAssignmentComplete(a.id));
    setJustDeleted([]);
    setJustDone(batch);
    setSelected(null);
  };

  // A click anywhere on a card opens its page, unless it landed on one of the card's own buttons, boxes or links.
  const openFromCard = (e: React.MouseEvent<HTMLElement>, asg: Assignment) => {
    if ((e.target as HTMLElement).closest(OWN_CONTROLS) !== null) return;
    if ((window.getSelection()?.toString() ?? '') !== '') return; // selecting text to copy is not a tap
    openPage(asg);
  };
  const openFromKey = (e: React.KeyboardEvent<HTMLElement>, asg: Assignment) => {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault(); // Space would otherwise scroll the page
    openPage(asg);
  };

  if (openId) return <AssignmentDetail id={openId} />;

  return (
    <div className="space-y-5 animate-fade-in pb-16">
      <div className="flex items-end justify-between gap-3">
        <div>
        <h1 className="sr-only md:not-sr-only text-3xl md:text-4xl font-semibold text-zinc-900 dark:text-zinc-50 tracking-tight">Tasks</h1>
        <p className="hidden md:block text-sm text-zinc-600 dark:text-zinc-400">Everything due, in one list.</p>
        </div>
        {assignments.length > 0 && !selected && <SelectToggle onClick={() => setSelected(new Set())} />}
      </div>

      {selected && (
        <SelectionBar
          count={chosen.length}
          total={filteredAssignments.length}
          onSelectAll={() => setSelected(new Set(filteredAssignments.map((a) => a.id)))}
          onClearAll={() => setSelected(new Set())}
          onCancel={() => setSelected(null)}
          onDelete={deleteChosen}
          onMarkDone={markChosenDone}
        />
      )}

      {/* Filter and Search Bar */}
      <div className="bg-surface-light dark:bg-surface-dark p-3.5 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 shadow-2xs space-y-2.5 transition-colors">
        <div className="flex flex-col md:flex-row items-center gap-2.5">
          {/* Search Box */}
          <div className="relative w-full md:flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-600 dark:text-zinc-400" />
            <input
              type="text"
              aria-label="Search tasks" placeholder="Search by title, course or notes"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-[44px] md:min-h-0 w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:focus:ring-blue-400 transition"
            />
          </div>

          {/* Quick Status Filter Pills */}
          <div className="flex items-center gap-1 bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg w-full md:w-auto self-start md:self-auto">
            {(['all', 'pending', 'completed'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSelectedStatus(s)}
                className={`min-h-[44px] md:min-h-0 flex-1 md:flex-none px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                  selectedStatus === s 
                    ? 'bg-surface-light dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-2xs font-semibold' 
                    : 'text-zinc-600 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Secondary Dropdown Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 text-xs">
          <div className="grid grid-cols-2 gap-2 w-full md:flex md:flex-wrap md:w-auto items-center md:gap-3 min-w-0 max-w-full">
            {/* Course filter: a long course name shortens inside the card instead of pushing past it */}
            <div className="flex items-center gap-1.5 min-w-0 max-w-full">
              <span className="hidden md:inline text-zinc-600 dark:text-zinc-400 tabular-nums text-xs">Course:</span>
              <select
                aria-label="Filter by course"
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                className="min-h-[44px] md:min-h-0 min-w-0 w-full md:w-auto max-w-full truncate px-2 py-0.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-zinc-800 text-xs tabular-nums text-zinc-700 dark:text-zinc-200 focus:outline-none"
              >
                <option value="all">All Courses ({assignments.length})</option>
                {courses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Priority filter */}
            <div className="flex items-center gap-1.5">
              <span className="hidden md:inline text-zinc-600 dark:text-zinc-400 tabular-nums text-xs">Priority:</span>
              <select
                aria-label="Filter by priority"
                value={selectedPriority}
                onChange={(e) => setSelectedPriority(e.target.value)}
                className="min-h-[44px] md:min-h-0 w-full md:w-auto px-2 py-0.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-zinc-800 text-xs tabular-nums text-zinc-700 dark:text-zinc-200 focus:outline-none"
              >
                <option value="all">All priorities</option>
                <option value="high">High priority</option>
                <option value="medium">Medium priority</option>
                <option value="low">Low priority</option>
              </select>
            </div>
          </div>

          <div className="text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
            {filteredAssignments.length} of {plural(assignments.length, 'task')}
          </div>
        </div>
      </div>

      {/* Linear-Tier Unified Issue Matrix Container */}
      <div className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark overflow-hidden divide-y divide-zinc-200/70 dark:divide-zinc-800/70 shadow-2xs">
        {filteredAssignments.length === 0 ? (
          <div className="py-12 text-center p-6">
            {assignments.length === 0 ? (
              <EmptyIllustration kind="assignments" className="h-28 w-36 mb-2" />
            ) : (
              <CheckSquare className="h-8 w-8 text-zinc-600 dark:text-zinc-400 mx-auto mb-2" />
            )}
            <h2 className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
              {assignments.length === 0 ? 'No tasks yet' : 'No tasks match filters'}
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-sm mx-auto mt-0.5">
              {assignments.length === 0
                ? 'Add a problem set, paper, exam or reading to start tracking deadlines.'
                : 'Nothing matches. Try another search or filter.'}
            </p>
            {assignments.length > 0 && searchQuery.trim() !== '' && (
              <div className="mt-4 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setEditingAssignment(null);
                    setNewTitle(searchQuery.trim().slice(0, LIMITS.assignmentTitle));
                    setModalOpen(true);
                  }}
                  className="px-3.5 py-1.5 min-h-[44px] rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-white/90 transition shadow-2xs cursor-pointer inline-flex items-center gap-1.5 max-w-full"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Add “{searchQuery.trim()}” as a task</span>
                </button>
              </div>
            )}
            {assignments.length === 0 && (
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  onClick={() => setModalOpen(true)}
                  className="px-3.5 py-1.5 min-h-[44px] rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-white/90 transition shadow-2xs cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add your first task</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          paginatedAssignments.map((asg, i) => {
            const isCompleted = asg.status === 'completed';
            const { label, isUrgent } = getDaysRemaining(asg.dueDate);
            const effectiveSubtasks: Subtask[] = asg.subtasks ?? [];
            const progress = progressInfo(asg);
            // One kind of note: the notes on the assignment's page (an older short note shows until the page folds it in).
            const preview = notesPreview(notesById.get(asg.id) || asg.notes || '');
            const fileBadge = summarizeCachedFiles([`asg_${asg.id}`]);

            const group = groupOf.get(asg.id)!;
            return (
              <React.Fragment key={asg.id}>
              {showHeadings && (i === 0 || groupOf.get(paginatedAssignments[i - 1]!.id) !== group) && (
                <h2 data-course-group={group} className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900/40 [overflow-wrap:anywhere]">
                  {group}
                </h2>
              )}
              <div className="relative">
              <LongPressRow
                enabled={!selected}
                onLongPress={() => setSelected(new Set([asg.id]))}
                inert={!!selected}
                ariaLabel={`Open details for "${asg.title}"`}
                onClick={(e) => openFromCard(e, asg)}
                onKeyDown={(e) => openFromKey(e, asg)}
                className={`p-3.5 cursor-pointer select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 transition-[background-color] duration-200 motion-reduce:transition-none hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 flex flex-col gap-1 ${
                  // finished: a muted background and the struck-through title; no fading, which dropped its text below 4.5:1 contrast
                  isCompleted ? 'bg-zinc-50 dark:bg-zinc-900/60 border-l-4 border-l-emerald-600 dark:border-l-emerald-500' : ''
                }`}
              >
                {/* Main Assignment Row */}
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-1">
                  <div className="flex items-center gap-3 overflow-hidden min-w-0 max-w-full">
                    <button
                      onClick={() => {
                        toggleAssignmentComplete(asg.id);
                        if (!isCompleted) celebrate(asg.title);
                      }}
                      className={`p-3.5 -m-3.5 text-zinc-600 dark:text-zinc-400 hover:text-emerald-500 dark:hover:text-emerald-400 transition-colors shrink-0 ${selected ? 'invisible' : ''}`}
                      title={isCompleted ? `Mark "${asg.title}" incomplete` : `Mark "${asg.title}" complete`}
                      aria-label={isCompleted ? `Mark "${asg.title}" incomplete` : `Mark "${asg.title}" complete`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="sf-enter h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>

                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-1 min-w-0 sm:overflow-hidden">
                      <span className="tabular-nums text-xs px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200/60 dark:border-zinc-700/60 max-w-full [overflow-wrap:anywhere] sm:shrink-0 sm:max-w-[16rem] sm:truncate">
                        {asg.course.split('—')[0].trim()}
                      </span>

                      <span
                        className={`text-xs font-medium [overflow-wrap:anywhere] order-last w-full sm:order-none sm:w-auto sm:truncate ${
                          isCompleted ? 'line-through text-zinc-600 dark:text-zinc-400' : 'text-zinc-900 dark:text-zinc-100'
                        }`}
                      >
                        {asg.title}
                      </span>
                      {kindOf(asg) !== 'assignment' && <KindBadge kind={kindOf(asg)} />}
                      {fileBadge.label && (
                        <span className="shrink-0 inline-flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                          <Paperclip className="h-3 w-3" aria-hidden="true" />
                          {fileBadge.label}
                        </span>
                      )}
                      {asg.sample && (
                        <span className="shrink-0 text-xs font-medium px-1.5 py-0.5 rounded border border-zinc-300 dark:border-zinc-600 text-zinc-600 dark:text-zinc-400">
                          Sample
                        </span>
                      )}

                    </div>
                  </div>

                  {/* Right Metadata & Controls */}
                  <div className="flex items-center gap-3 shrink-0 ml-auto">
                    {/* Priority — monochrome text only */}
                    <span className="tabular-nums text-xs text-zinc-600 dark:text-zinc-400 hidden sm:inline capitalize">
                      {asg.priority}
                    </span>

                    {/* Progress: a percentage from the checklist ticks, or the simple status in words when there is no checklist */}
                    {isCompleted ? null : progress.mode === 'checklist' ? (
                      <div
                        className="hidden lg:flex items-center gap-1.5 tabular-nums text-xs text-zinc-600 dark:text-zinc-400"
                        title={progress.note}
                      >
                        <div className="w-12 bg-zinc-100 dark:bg-zinc-800 rounded-full h-1 overflow-hidden">
                          <div
                            className="bg-zinc-400 dark:bg-zinc-500 h-full rounded-full"
                            style={{ width: `${progress.progress}%` }}
                          />
                        </div>
                        <span className="tabular-nums">{progress.progress}%</span>
                      </div>
                    ) : (
                      <span data-testid="item-status" className="hidden lg:inline text-xs text-zinc-600 dark:text-zinc-400">
                        {progress.note}
                      </span>
                    )}

                    {/* Due date, or "Done" once it is finished: "9d overdue" on finished work was wrong */}
                    {isCompleted ? (
                      <span data-testid="done-badge" className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Done
                      </span>
                    ) : (
                    <span
                      className={`tabular-nums text-xs  ${
                        isUrgent && !isCompleted
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {label}
                    </span>
                    )}

                    {/* Edit and Delete Actions */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleEdit(asg)}
                        className="min-h-[44px] min-w-[44px] -my-3 inline-flex items-center justify-center rounded text-zinc-600 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                        title="Edit Assignment"
                        aria-label={`Edit assignment "${asg.title}"`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          deleteAssignment(asg.id);
                          setJustDeleted([asg]);
                        }}
                        className={`min-h-[44px] min-w-[44px] -my-3 inline-flex items-center justify-center rounded text-zinc-600 dark:text-zinc-400 ${DANGER_ICON} transition`}
                        title="Delete Assignment"
                        aria-label={`Delete assignment "${asg.title}"`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <ActionMenu
                        label={`More actions for "${asg.title}"`}
                        inert={!!selected}
                        buttonClassName="-my-3"
                        items={[
                          {
                            id: 'notes',
                            label: preview ? 'Open notes' : 'Add notes',
                            icon: <FileText className="h-4 w-4" />,
                            onClick: () => openPage(asg)
                          },
                          {
                            id: 'toggle',
                            label: isCompleted ? 'Mark incomplete' : 'Mark complete',
                            icon: isCompleted ? <Circle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />,
                            onClick: () => toggleAssignmentComplete(asg.id)
                          },
                          {
                            id: 'select',
                            label: 'Select',
                            icon: <CheckSquare className="h-4 w-4" />,
                            onClick: () => setSelected(new Set([asg.id]))
                          },
                          {
                            id: 'edit',
                            label: 'Edit',
                            icon: <Edit3 className="h-4 w-4" />,
                            onClick: () => handleEdit(asg)
                          },
                          {
                            id: 'delete',
                            label: 'Delete',
                            icon: <Trash2 className="h-4 w-4" />,
                            danger: true,
                            onClick: () => {
                              deleteAssignment(asg.id);
                              setJustDeleted([asg]);
                            }
                          }
                        ]}
                      />
                    </div>
                  </div>
                </div>

                {preview && (
                  <p className="pl-7 pr-2 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-1">
                    {preview}
                  </p>
                )}

                {(effectiveSubtasks.length > 0 || addingFor === asg.id) && (
                  <details open={addingFor === asg.id || undefined} className="pl-7 pr-2 border-t border-zinc-100 dark:border-zinc-800/60">
                    <summary className="min-h-[44px] md:min-h-0 md:py-2 flex items-center cursor-pointer text-xs text-zinc-600 dark:text-zinc-400">
                      {effectiveSubtasks.length > 0 ? `Checklist · ${effectiveSubtasks.filter((st) => st.completed).length} of ${effectiveSubtasks.length} done` : 'Checklist'}
                    </summary>
                    <div className="space-y-1.5 pb-2">
                    {effectiveSubtasks.length > 0 && (
                      <>
                        <div className="text-xs text-zinc-600 dark:text-zinc-400">Progress is worked out from these.</div>
                        <ul className="grid grid-cols-1 sm:grid-cols-3 gap-1">
                          {effectiveSubtasks.map((st) => (
                            <li key={st.id}>
                              <label className="min-h-[44px] md:min-h-0 flex items-center gap-2 p-1 rounded hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60 cursor-pointer text-sm">
                                <input
                                  type="checkbox"
                                  checked={st.completed}
                                  onChange={() => {
                                    toggleSubtask(asg.id, st.id);
                                    // ticking the last open item finishes the assignment
                                    if (!st.completed && !isCompleted && effectiveSubtasks.filter((x) => !x.completed).length === 1) celebrate(asg.title);
                                  }}
                                  className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700 text-blue-600 cursor-pointer"
                                />
                                <span
                                  className={`truncate ${
                                    st.completed ? 'line-through text-zinc-600 dark:text-zinc-400' : 'text-zinc-700 dark:text-zinc-300'
                                  }`}
                                >
                                  {st.title}
                                </span>
                              </label>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    {!isCompleted && (
                      <input
                        type="text"
                        aria-label={`Add a subtask to ${asg.title}`}
                        maxLength={LIMITS.subtaskTitle}
                        placeholder="Add a subtask and press Enter"
                        autoFocus={addingFor === asg.id && effectiveSubtasks.length === 0}
                        value={newSubtaskInputs[asg.id] || ''}
                        onChange={(e) => setNewSubtaskInputs((prev) => ({ ...prev, [asg.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && (newSubtaskInputs[asg.id] || '').trim()) {
                            e.preventDefault();
                            addSubtask(asg.id, newSubtaskInputs[asg.id].trim());
                            setNewSubtaskInputs((prev) => ({ ...prev, [asg.id]: '' }));
                          }
                        }}
                        className="min-h-[44px] md:min-h-0 w-full max-w-sm px-2.5 py-1.5 text-sm rounded border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-850 text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    )}
                    </div>
                  </details>
                )}
                {!isCompleted && effectiveSubtasks.length === 0 && addingFor !== asg.id && (
                  <div className="pl-7">
                    <button
                      type="button"
                      onClick={() => setAddingFor(asg.id)}
                      className="inline-flex items-center min-h-[44px] md:min-h-0 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 underline-offset-2 hover:underline cursor-pointer"
                    >
                      Add subtasks
                    </button>
                  </div>
                )}
              </LongPressRow>
              {selected && <SelectCheck label={`Select assignment ${asg.title}`} checked={selected.has(asg.id)} onChange={() => toggleSelected(asg.id)} corner="left" />}
              </div>
              </React.Fragment>
            );
          })
        )}

        {/* Linear-Grade Pagination Footer */}
        {filteredAssignments.length > ITEMS_PER_PAGE && (
          <div className="p-3 bg-zinc-50/50 dark:bg-zinc-850/40 border-t border-zinc-200/70 dark:border-zinc-800/70 flex items-center justify-between text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
            <span>
              Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, filteredAssignments.length)} of {filteredAssignments.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                aria-label="Previous page"
                className="px-2.5 py-1 rounded border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-zinc-50 dark:hover:bg-zinc-700 transition"
              >
                Previous
              </button>
              <span className="px-2 text-zinc-600 dark:text-zinc-400">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                aria-label="Next page"
                className="px-2.5 py-1 rounded border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-zinc-50 dark:hover:bg-zinc-700 transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {justDone.length > 0 && (
        <div
          role="status"
          className="sf-enter fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-6 z-40 flex items-center gap-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2.5 text-sm shadow-lg max-w-[calc(100vw-2rem)]"
        >
          <span className="truncate">Marked {plural(justDone.length, 'task')} done</span>
          <button
            type="button"
            onClick={() => {
              // Only ones still done are put back (a student may have un-ticked one in the meantime). Without a checklist the status
              // decides progress, so the old status is exact; with one, un-ticking recalculates from the checklist, as it always does.
              const done = new Set(assignments.filter((a) => a.status === 'completed').map((a) => a.id));
              for (const a of justDone.filter((x) => done.has(x.id))) {
                if (a.subtasks?.length) toggleAssignmentComplete(a.id);
                else updateAssignment(a.id, { status: a.status });
              }
              setJustDone([]);
            }}
            className="min-h-[44px] px-2 font-semibold underline underline-offset-2 cursor-pointer shrink-0"
          >
            Undo
          </button>
        </div>
      )}

      {justDeleted.length > 0 && (
        <div
          role="status"
          className="sf-enter fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-6 z-40 flex items-center gap-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2.5 text-sm shadow-lg max-w-[calc(100vw-2rem)]"
        >
          <span className="truncate">{justDeleted.length === 1 ? `Deleted “${justDeleted[0]!.title}”` : `Deleted ${plural(justDeleted.length, 'task')}`}</span>
          <button
            type="button"
            onClick={() => {
              justDeleted.forEach(restoreAssignment);
              setJustDeleted([]);
            }}
            className="min-h-[44px] px-2 font-semibold underline underline-offset-2 cursor-pointer shrink-0"
          >
            Undo
          </button>
        </div>
      )}

      <AssignmentModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setNewTitle(undefined);
        }}
        assignmentToEdit={editingAssignment}
        initialTitle={newTitle}
      />
    </div>
  );
};
