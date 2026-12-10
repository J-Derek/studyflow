import React, { useEffect, useMemo, useState } from 'react';
import { deleteFilesForNote } from '../lib/localFiles';
import { dropCachedNoteFiles, useFilesSummary } from '../lib/filesCache';
import { CheckSquare, FileText, LayoutGrid, Link2, List, Paperclip, Pin, PinOff, Plus, Search, Trash2 } from 'lucide-react';
import { EmptyIllustration } from '../components/EmptyIllustration';
import { ActionMenu } from '../components/ActionMenu';
import { useLongPress } from '../lib/useLongPress';
import { useStudyFlowStore } from '../store/studyFlowStore';
import type { Assignment, Note } from '../types';
import { NoteDialog } from '../components/NoteDialog';
import { ShareNoteDialog } from '../components/ShareNoteDialog';
import { WritingSpace } from '../components/WritingSpace';
import { assignmentWritings, courseCode } from '../utils/assignmentWriting';
import { NOTE_FORMAT, plainText } from '../utils/miniMarkdown';
import { readNotesView, saveNotesView, type NotesView } from '../utils/notesView';
import { plural } from '../utils/formatters';
import { confirmAction } from '../lib/confirm';
import { SelectCheck, SelectionBar, SelectToggle } from '../components/BulkSelect';
import { groupByCourse } from '../utils/courses';
import { navigate, NEW_NOTE, noteIdFromPath, notePath, usePath } from '../lib/route';

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

/** A deleted note's PDFs (kept on this device only) go once Undo is no longer offered. */
const dropFiles = (gone: Note[]) =>
  gone.forEach((n) => {
    deleteFilesForNote(n.id).catch(() => undefined);
    dropCachedNoteFiles(n.id);
  });

/** Opens a note (or a new one, with null) as its own page. The list is remembered so Back returns to it. */
const openPage = (id: string | null) => navigate(notePath(id), { state: { fromNotesList: true } });

/** About four lines of a note, fading out when there is more, so a long note never runs down the page. */
const Preview: React.FC<{ text: string }> = ({ text }) => {
  const long = text.length > 180 || text.split('\n').length > 4;
  return (
    <span
      data-testid="note-preview"
      data-clamped={long ? 'true' : undefined}
      className={`mt-1 w-full text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap [overflow-wrap:anywhere] line-clamp-4 ${
        long ? '[mask-image:linear-gradient(to_bottom,black_55%,transparent)]' : ''
      }`}
    >
      {text}
    </span>
  );
};

interface NoteCardProps {
  note: Note;
  view: NotesView;
  selected: Set<string> | null;
  onOpen: () => void;
  onTogglePin: () => void;
  onShare: () => void;
  onSelect: () => void;
  onToggleSelected: () => void;
  onDelete: () => void;
}

const NoteCard: React.FC<NoteCardProps> = ({ note: n, view, selected, onOpen, onTogglePin, onShare, onSelect, onToggleSelected, onDelete }) => {
  const { handlers, consumeLongPress } = useLongPress(onSelect, !selected);
  const files = useFilesSummary([n.id]);

  return (
    <li className="relative">
      <button
        type="button"
        inert={!!selected}
        {...handlers}
        onClick={() => {
          if (consumeLongPress()) return;
          onOpen();
        }}
        className={`w-full h-full flex flex-col items-start justify-start text-left pr-24 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors cursor-pointer select-none ${
          view === 'list' ? 'px-4 py-3' : 'p-4'
        }`}
      >
        <span className="flex w-full flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
          {n.course && <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">{n.course}</span>}
          <span>{formatDate(n.editedAt)}</span>
          {files.label && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
              <Paperclip className="h-3 w-3" aria-hidden="true" />
              {files.label}
            </span>
          )}
        </span>
        <span className={`mt-1.5 font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50 [overflow-wrap:anywhere] ${view === 'list' ? 'line-clamp-1' : 'line-clamp-2'}`}>{n.title}</span>
        {n.body && view === 'grid' && <Preview text={plainText(n.body, NOTE_FORMAT)} />}
        {n.body && view === 'list' && (
          <span className="mt-0.5 w-full text-sm text-zinc-700 dark:text-zinc-300 [overflow-wrap:anywhere] line-clamp-1">{plainText(n.body, NOTE_FORMAT)}</span>
        )}
      </button>
      <button
        type="button"
        inert={!!selected}
        aria-pressed={n.pinned}
        aria-label={n.pinned ? `Unpin note ${n.title}` : `Pin note ${n.title}`}
        title={n.pinned ? 'Unpin' : 'Pin to top'}
        onClick={onTogglePin}
        className="absolute top-1 right-12 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
      >
        <Pin className={`h-4 w-4 ${n.pinned ? 'fill-current text-blue-700 dark:text-blue-400' : ''}`} aria-hidden="true" />
      </button>
      <div className="absolute top-1 right-1">
        <ActionMenu
          label={`More actions for ${n.title}`}
          inert={!!selected}
          items={[
            {
              id: 'share',
              label: n.shareId ? 'Shared by link' : 'Share by link',
              ariaLabel: n.shareId ? `Shared by link: manage the link for ${n.title}` : `Share note ${n.title}`,
              icon: <Link2 className="h-4 w-4" />,
              active: !!n.shareId,
              onClick: onShare
            },
            {
              id: 'pin',
              label: n.pinned ? 'Unpin' : 'Pin to top',
              icon: n.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />,
              onClick: onTogglePin
            },
            {
              id: 'select',
              label: 'Select',
              icon: <CheckSquare className="h-4 w-4" />,
              onClick: onSelect
            },
            {
              id: 'delete',
              label: 'Delete',
              icon: <Trash2 className="h-4 w-4" />,
              danger: true,
              onClick: onDelete
            }
          ]}
        />
      </div>
      {selected && <SelectCheck label={`Select note ${n.title}`} checked={selected.has(n.id)} onChange={onToggleSelected} corner="right" />}
    </li>
  );
};

export const NotesPage: React.FC = () => {
  const { notes, drafts, assignments, grades, addNote, updateNote, deleteNote, restoreNote } = useStudyFlowStore();
  const [query, setQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [view, setViewState] = useState<NotesView>(readNotesView);
  const setView = (v: NotesView) => {
    setViewState(v);
    saveNotesView(v);
  };
  // A note is its own full-screen page: /notes/<id> to read or edit it, /notes/new to write one. Back and a refresh both work.
  // null: the list. { id: null }: writing a new note. { id }: reading or editing that note.
  const routeNote = noteIdFromPath(usePath());
  const open: { id: string | null } | null = routeNote === null ? null : routeNote === NEW_NOTE ? { id: null } : { id: routeNote };
  // The last deleted note (or the last batch deleted together) stays recoverable for a few seconds, with one Undo.
  const [justDeleted, setJustDeleted] = useState<Note[]>([]);
  // null: not selecting. Otherwise the ids ticked for deleting together.
  const [selected, setSelected] = useState<Set<string> | null>(null);
  // The assignment whose writing is open in the writing space (the same one the Assignments page opens).
  const [writingFor, setWritingFor] = useState<Assignment | null>(null);
  // The note whose share-by-link dialog is open.
  const [sharingId, setSharingId] = useState<string | null>(null);
  const sharingNote = sharingId ? notes.find((n) => n.id === sharingId) ?? null : null;

  useEffect(() => {
    if (justDeleted.length === 0) return;
    const gone = justDeleted;
    const t = window.setTimeout(() => {
      dropFiles(gone);
      setJustDeleted([]);
    }, 8000);
    return () => window.clearTimeout(t);
  }, [justDeleted]);

  // Writing done for assignments is listed here too, so everything the student wrote can be found in one place.
  const allWritings = useMemo(() => assignmentWritings(drafts, assignments, { query: '', course: 'all' }), [drafts, assignments]);
  const writings = useMemo(() => assignmentWritings(drafts, assignments, { query, course: courseFilter }), [drafts, assignments, query, courseFilter]);
  const hasAnything = notes.length > 0 || allWritings.length > 0;

  const noteCourses = useMemo(
    () => [...new Set([...notes.map((n) => n.course), ...allWritings.map((w) => courseCode(w.assignment.course))].filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [notes, allWritings]
  );
  const hasUncategorised = notes.some((n) => !n.course);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((n) => (courseFilter === 'all' ? true : courseFilter === 'none' ? !n.course : n.course === courseFilter))
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q) || n.course.toLowerCase().includes(q))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.editedAt.localeCompare(a.editedAt));
  }, [notes, query, courseFilter]);

  // Under their course, in the order of the course list; notes with no course (or one not in the list) under Other. Headings show once
  // there is a course to tell apart.
  const groups = useMemo(() => groupByCourse(visible, grades), [visible, grades]);
  const showHeadings = groups.some((g) => g.key !== 'other');

  const openNote = open?.id ? notes.find((n) => n.id === open.id) ?? null : null;
  // If the note being read is deleted somewhere else, the dialog goes away instead of turning into a blank new note.
  const dialogOpen = open !== null && (open.id === null || openNote !== null);

  // Back to the list: the browser's Back when the note was opened from the list, otherwise the list replaces this address.
  const close = () => {
    if (window.history.state?.fromNotesList) window.history.back();
    else navigate('/notes', { replace: true });
  };

  // Only ticked notes still in the list count (a search may have hidden some, another device may have deleted some).
  const chosen = selected ? visible.filter((n) => selected.has(n.id)) : [];
  const toggleSelected = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const deleteChosen = async () => {
    const batch = chosen;
    const many = plural(batch.length, 'note');
    if (!(await confirmAction({ title: `Delete ${many}?`, body: 'You can undo this for a few seconds.', confirmLabel: `Delete ${many}` }))) return;
    dropFiles(justDeleted);
    batch.forEach((n) => deleteNote(n.id));
    setJustDeleted(batch);
    setSelected(null);
  };

  // A note picked in the search palette opens here.
  const pendingOpen = useStudyFlowStore((s) => s.pendingOpen);
  const requestOpen = useStudyFlowStore((s) => s.requestOpen);
  useEffect(() => {
    if (pendingOpen?.kind !== 'note') return;
    openPage(pendingOpen.id);
    requestOpen(null);
  }, [pendingOpen, requestOpen]);


  return (
    <div className="space-y-6 animate-fade-in pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="sr-only md:not-sr-only text-3xl md:text-4xl font-semibold text-zinc-900 dark:text-zinc-50 tracking-tight">Notes</h1>
          <p className="hidden md:block text-sm text-zinc-600 dark:text-zinc-400">Keep what you learn in one place, by course.</p>
        </div>
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
          {/* last on phones, so the view switch and New note keep their row */}
          {notes.length > 0 && !selected && (
            <div className="order-last sm:order-first">
              <SelectToggle onClick={() => setSelected(new Set())} />
            </div>
          )}
          <div role="group" aria-label="Notes view" className="flex items-center gap-1 bg-surface-light dark:bg-surface-dark border border-zinc-200/80 dark:border-zinc-800/80 rounded-lg p-0.5 shadow-2xs">
            {(['grid', 'list'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] md:min-h-0 px-3 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer ${
                  view === v ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {v === 'grid' ? <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" /> : <List className="h-3.5 w-3.5" aria-hidden="true" />}
                {v}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => openPage(null)}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New note</span>
          </button>
        </div>
      </div>

      {hasAnything && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-600 dark:text-zinc-400" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search notes"
              placeholder="Search your notes"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full min-h-[44px] pl-9 pr-3 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-surface-light dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          {(noteCourses.length > 0 || hasUncategorised) && noteCourses.length > 0 && (
            <select
              aria-label="Filter by course"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-surface-light dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
            >
              <option value="all">All courses</option>
              {noteCourses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              {hasUncategorised && <option value="none">No course</option>}
            </select>
          )}
        </div>
      )}

      {selected && (
        <SelectionBar
          count={chosen.length}
          total={visible.length}
          onSelectAll={() => setSelected(new Set(visible.map((n) => n.id)))}
          onClearAll={() => setSelected(new Set())}
          onCancel={() => setSelected(null)}
          onDelete={deleteChosen}
        />
      )}

      {notes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 p-8 text-center space-y-3">
          <EmptyIllustration kind="notes" className="h-28 w-36" />
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">No notes yet</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
            Write down what the lecturer said, a summary of a reading, or a link to the slides. Try “Week 3: key points” or “Exam tips”.
          </p>
          <button
            type="button"
            onClick={() => openPage(null)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add your first note</span>
          </button>
        </div>
      ) : visible.length === 0 ? (
        writings.length === 0 && <p className="text-sm text-zinc-600 dark:text-zinc-400 py-6 text-center">No notes match. Try a different word or course.</p>
      ) : (
        <div data-testid="notes-list" data-view={view} className="space-y-5">
          {groups.map((g) => (
            <section key={g.key} aria-label={showHeadings ? g.label : undefined} data-course-group={g.label} className="space-y-2">
              {showHeadings && <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400 [overflow-wrap:anywhere]">{g.label}</h2>}
        <ul className={view === 'list' ? 'space-y-2' : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3'}>
          {g.items.map((n) => (
            <NoteCard
              key={n.id}
              note={n}
              view={view}
              selected={selected}
              onOpen={() => openPage(n.id)}
              onTogglePin={() => updateNote(n.id, { pinned: !n.pinned }, { touch: false })}
              onShare={() => setSharingId(n.id)}
              onSelect={() => setSelected(new Set([n.id]))}
              onToggleSelected={() => toggleSelected(n.id)}
              onDelete={() => {
                dropFiles(justDeleted);
                deleteNote(n.id);
                setJustDeleted([n]);
              }}
            />
          ))}
        </ul>
            </section>
          ))}
        </div>
      )}

      {writings.length > 0 && (
        <section aria-labelledby="from-assignments-heading" className="space-y-3">
          <div className="space-y-0.5">
            <h2 id="from-assignments-heading" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              From Assignments
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">What you wrote in the writing space for an assignment. It opens where you wrote it.</p>
          </div>
          <ul className={view === 'list' ? 'space-y-2' : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3'}>
            {writings.map(({ assignment, draft }) => (
              <li key={draft.id}>
                <button
                  type="button"
                  inert={!!selected}
                  onClick={() => setWritingFor(assignment)}
                  className="w-full h-full flex flex-col items-start justify-start text-left p-4 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-surface-light dark:bg-surface-dark hover:border-zinc-500 dark:hover:border-zinc-500 transition-colors cursor-pointer"
                >
                  <span className="flex w-full flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200">
                      <FileText className="h-3 w-3" aria-hidden="true" />
                      Assignment writing
                    </span>
                    {courseCode(assignment.course) && <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">{courseCode(assignment.course)}</span>}
                    <span>{formatDate(draft.editedAt)}</span>
                  </span>
                  <span className="mt-1.5 font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50 [overflow-wrap:anywhere] line-clamp-2">
                    From Assignments: {assignment.title}
                  </span>
                  <Preview text={plainText(draft.body)} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sharingNote && <ShareNoteDialog note={sharingNote} onClose={() => setSharingId(null)} />}

      {writingFor && <WritingSpace assignment={writingFor} onClose={() => setWritingFor(null)} />}

      {dialogOpen && (
        <NoteDialog
          key={open?.id ?? 'new'}
          note={openNote}
          onClose={close}
          onSave={(data, id) => {
            if (!id) return addNote(data);
            updateNote(id, data);
            return id;
          }}
          onDelete={(n) => {
            // A second delete replaces the undo toast, so the earlier PDFs go now.
            dropFiles(justDeleted);
            deleteNote(n.id);
            setJustDeleted([n]);
            close();
          }}
          onTogglePin={(n) => {
            updateNote(n.id, { pinned: !n.pinned }, { touch: false });
            close();
          }}
          onShare={(n) => setSharingId(n.id)}
        />
      )}

      {justDeleted.length > 0 && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-6 z-40 flex items-center gap-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-4 py-2.5 text-sm shadow-lg max-w-[calc(100vw-2rem)]"
        >
          <span className="truncate">{justDeleted.length === 1 ? `Deleted “${justDeleted[0]!.title}”` : `Deleted ${plural(justDeleted.length, 'note')}`}</span>
          <button
            type="button"
            onClick={() => {
              justDeleted.forEach(restoreNote);
              setJustDeleted([]);
            }}
            className="min-h-[44px] px-2 font-semibold underline underline-offset-2 cursor-pointer shrink-0"
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
};
