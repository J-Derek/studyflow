import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { confirmAction } from '../lib/confirm';
import { ArrowLeft, CheckCircle2, ChevronRight, Circle, Edit3, Link2, Maximize2, NotebookPen, Paperclip, Pencil, Plus, X } from 'lucide-react';
import { readTimeMinutes } from '../utils/wordCount';
import { MiniMarkdown } from './MiniMarkdown';
import { useStudyFlowStore } from '../store/studyFlowStore';
import type { Assignment, Note } from '../types';
import { getDaysRemaining } from '../utils/formatters';
import { LIMITS } from '../utils/limits';
import { kindOf } from '../utils/kinds';
import { MAX_DRAFT_BODY } from '../services/firestoreMappers';
import { useDraftText } from '../lib/useDraftText';
import { navigate } from '../lib/route';
import { useAccountDataReady } from '../lib/useAccountDataReady';
import { AssignmentModal } from './AssignmentModal';
import { WritingSpace } from './WritingSpace';
import { WritingEditor } from './WritingEditor';
import { KindBadge } from './KindBadge';
import { celebrate } from './CelebrateBurst';
import { DANGER_ICON } from '../utils/dangerStyles';
import { NoteAttachments } from './NoteAttachments';
import { dropCachedNoteFiles, useFilesSummary } from '../lib/filesCache';
import { ResourceLinks } from './ResourceLinks';
import { useResourceLinks } from '../utils/courseLinks';
import { NoteDialog } from './NoteDialog';
import { deleteFilesForNote } from '../lib/localFiles';
import { linkNoteToTask, useTaskNoteIds } from '../utils/taskNotes';
import { belongsToCourse } from '../utils/courses';

const button =
  'inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-md border border-zinc-300 dark:border-zinc-600 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer';

const BackLink: React.FC = () => (
  <button
    type="button"
    onClick={() => navigate('/assignments')}
    className="inline-flex items-center gap-1.5 min-h-[44px] -ml-2 px-2 rounded-md text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
  >
    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
    All tasks
  </button>
);

/** "15 Jan 2030, 23:59" from the stored day and time. */
function dueText(a: Assignment): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a.dueDate ?? '');
  if (!m) return '';
  const day = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return a.dueTime ? `${day}, ${a.dueTime}` : day;
}

const TaskNoteRow: React.FC<{ note: Note; onOpen: () => void }> = ({ note, onOpen }) => {
  const files = useFilesSummary([note.id]);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="w-full min-h-[44px] py-2 flex items-center gap-2 text-left text-sm text-zinc-900 dark:text-zinc-100 hover:underline underline-offset-2 cursor-pointer"
      >
        <NotebookPen className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
        <span className="flex-1 min-w-0 truncate font-medium">{note.title || 'Untitled note'}</span>
        {files.label && (
          <span className="shrink-0 px-1.5 py-0.5 rounded text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
            {files.label}
          </span>
        )}
        <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
      </button>
    </li>
  );
};

/** One task on its own page (/assignments/<id> or /tasks/<id>): checklist, inline notes, multiple linked full notes, file attachments, and links/videos. */
export const AssignmentDetail: React.FC<{ id: string }> = ({ id }) => {
  const asg = useStudyFlowStore((s) => s.assignments.find((a) => a.id === id));
  const {
    notes,
    addNote,
    updateNote,
    deleteNote,
    toggleAssignmentComplete,
    toggleSubtask,
    addSubtask,
    deleteSubtask,
    saveDraft,
    updateAssignment
  } = useStudyFlowStore();
  const [editing, setEditing] = useState(false);
  const [newSubtask, setNewSubtask] = useState('');
  const [fullScreen, setFullScreen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState<{ id: string | null } | null>(null);

  const fileNoteId = `asg_${id}`;
  const filesSummary = useFilesSummary([fileNoteId]);
  const taskLinks = useResourceLinks({ assignmentId: id });
  const linkedIds = useTaskNoteIds(id);

  const relatedNotes = useMemo(() => {
    if (!asg) return [];
    const seen = new Set<string>();
    const out: Note[] = [];
    for (const nid of linkedIds) {
      const found = notes.find((n) => n.id === nid);
      if (found && !seen.has(found.id)) {
        seen.add(found.id);
        out.push(found);
      }
    }
    if (asg.course && asg.course !== 'General') {
      for (const n of notes) {
        if (!seen.has(n.id) && belongsToCourse(n.course, { courseCode: asg.course })) {
          seen.add(n.id);
          out.push(n);
        }
      }
    }
    return out;
  }, [asg, linkedIds, notes]);

  const activeNote = noteOpen?.id ? notes.find((n) => n.id === noteOpen.id) ?? null : null;
  const noteDialogOpen = noteOpen !== null && (noteOpen.id === null || activeNote !== null);

  const flushNotes = useRef<() => void>(() => {});
  const fullScreenButton = useRef<HTMLButtonElement | null>(null);
  const cameFromFullScreen = useRef(false);
  useEffect(() => {
    if (fullScreen || !cameFromFullScreen.current) return;
    cameFromFullScreen.current = false;
    const frame = requestAnimationFrame(() => fullScreenButton.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [fullScreen]);
  const dataReady = useAccountDataReady();

  const hasOldNote = !!asg?.notes?.trim();
  useEffect(() => {
    if (!hasOldNote) return;
    const s = useStudyFlowStore.getState();
    const old = s.assignments.find((a) => a.id === id)?.notes?.trim();
    if (!old) return;
    const draft = s.drafts.find((d) => d.id === id)?.body ?? '';
    saveDraft(id, draft.trim() ? `${old}\n\n${draft}` : old);
    updateAssignment(id, { notes: '' });
  }, [hasOldNote, id, saveDraft, updateAssignment]);

  if (!asg && !dataReady) {
    return (
      <div className="space-y-3 animate-fade-in" role="status" aria-live="polite">
        <BackLink />
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Loading your task…</p>
      </div>
    );
  }

  if (!asg) {
    return (
      <div className="space-y-3 animate-fade-in">
        <BackLink />
        <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">This task isn't here</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">It may have been deleted, or the link is not quite right.</p>
      </div>
    );
  }

  const isCompleted = asg.status === 'completed';
  const { label, isUrgent } = getDaysRemaining(asg.dueDate);
  const subtasks = asg.subtasks ?? [];
  const kind = kindOf(asg);
  const defaultCourse = asg.course && asg.course !== 'General' ? asg.course : '';

  const toggleDone = () => {
    toggleAssignmentComplete(asg.id);
    if (!isCompleted) celebrate(asg.title);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-16 w-full">
      <BackLink />

      <header className="space-y-2">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{asg.course}</p>
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 [overflow-wrap:anywhere]">{asg.title}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <KindBadge kind={kind} />
          {isCompleted ? (
            <span data-testid="done-badge" className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Done
            </span>
          ) : (
            <span className={isUrgent ? 'text-red-600 dark:text-red-400' : 'text-zinc-600 dark:text-zinc-400'}>
              {label}
              {dueText(asg) && <span className="text-zinc-600 dark:text-zinc-400"> · {dueText(asg)}</span>}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={toggleDone} className={button}>
            {isCompleted ? <Circle className="h-4 w-4" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
            {isCompleted ? 'Mark not done' : 'Mark done'}
          </button>
          <button type="button" onClick={() => setEditing(true)} className={button}>
            <Edit3 className="h-4 w-4" aria-hidden="true" />
            Edit
          </button>
          <button type="button" onClick={() => setNoteOpen({ id: null })} className={button}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add note
          </button>
        </div>
      </header>

      <section aria-labelledby="asg-checklist" className="space-y-2">
        <h2 id="asg-checklist" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Checklist
          {subtasks.length > 0 && (
            <span className="ml-2 font-normal text-zinc-600 dark:text-zinc-400 tabular-nums">
              {subtasks.filter((s) => s.completed).length} of {subtasks.length} done
            </span>
          )}
        </h2>
        {subtasks.length > 0 && (
          <ul className="space-y-0.5">
            {subtasks.map((st) => (
              <li key={st.id} className="flex items-center gap-1">
                <label className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 px-1 rounded hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60 cursor-pointer text-sm">
                  <input
                    type="checkbox"
                    checked={st.completed}
                    onChange={() => {
                      toggleSubtask(asg.id, st.id);
                      if (!st.completed && !isCompleted && subtasks.filter((x) => !x.completed).length === 1) celebrate(asg.title);
                    }}
                    className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700 text-blue-600 cursor-pointer"
                  />
                  <span className={`[overflow-wrap:anywhere] ${st.completed ? 'line-through text-zinc-600 dark:text-zinc-400' : 'text-zinc-800 dark:text-zinc-200'}`}>{st.title}</span>
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    if (await confirmAction({ title: `Remove "${st.title}"?`, body: 'It is taken off this checklist.', confirmLabel: 'Remove' })) deleteSubtask(asg.id, st.id);
                  }}
                  aria-label={`Remove "${st.title}"`}
                  className={`shrink-0 flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md text-zinc-600 dark:text-zinc-400 ${DANGER_ICON} cursor-pointer`}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          type="text"
          aria-label={`Add a subtask to ${asg.title}`}
          maxLength={LIMITS.subtaskTitle}
          placeholder="Add a subtask and press Enter"
          value={newSubtask}
          onChange={(e) => setNewSubtask(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && newSubtask.trim()) {
              e.preventDefault();
              addSubtask(asg.id, newSubtask.trim());
              setNewSubtask('');
            }
          }}
          className="min-h-[44px] w-full max-w-md px-3 py-2 text-sm rounded-md border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </section>

      {/* Multiple full Notes tied to this task or its course */}
      {relatedNotes.length > 0 && (
        <section aria-label="Task notes" className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark px-4 py-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Linked notes <span className="font-normal text-zinc-500 tabular-nums">{relatedNotes.length}</span>
            </h2>
            <button type="button" onClick={() => setNoteOpen({ id: null })} className={button}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add note
            </button>
          </div>
          <ul className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
            {relatedNotes.map((n) => (
              <TaskNoteRow key={n.id} note={n} onOpen={() => setNoteOpen({ id: n.id })} />
            ))}
          </ul>
        </section>
      )}

      {/* Direct File Attachments & YouTube / External Links for this task */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <section aria-label="Task files" className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark px-4">
          <button
            type="button"
            aria-expanded={filesOpen || filesSummary.total > 0}
            onClick={() => setFilesOpen((o) => !o)}
            className="w-full min-h-[52px] flex items-center gap-2 text-left cursor-pointer"
          >
            <Paperclip className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Files</span>
            {filesSummary.label ? (
              <span className="text-xs text-zinc-600 dark:text-zinc-400">· {filesSummary.label}</span>
            ) : (
              <span className="text-xs text-zinc-500 dark:text-zinc-400">· Attach PDFs or docs</span>
            )}
            <ChevronRight
              className={`ml-auto h-4 w-4 shrink-0 text-zinc-500 motion-safe:transition-transform ${
                filesOpen || filesSummary.total > 0 ? 'rotate-90' : ''
              }`}
              aria-hidden="true"
            />
          </button>
          {(filesOpen || filesSummary.total > 0) && (
            <div className="pb-4">
              <NoteAttachments noteId={fileNoteId} />
            </div>
          )}
        </section>

        <section aria-label="Task links and videos" className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark px-4">
          <button
            type="button"
            aria-expanded={linksOpen || taskLinks.length > 0}
            onClick={() => setLinksOpen((o) => !o)}
            className="w-full min-h-[52px] flex items-center gap-2 text-left cursor-pointer"
          >
            <Link2 className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Links & videos</span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              · {taskLinks.length > 0 ? `${taskLinks.length} saved` : 'YouTube or web links'}
            </span>
            <ChevronRight
              className={`ml-auto h-4 w-4 shrink-0 text-zinc-500 motion-safe:transition-transform ${
                linksOpen || taskLinks.length > 0 ? 'rotate-90' : ''
              }`}
              aria-hidden="true"
            />
          </button>
          {(linksOpen || taskLinks.length > 0) && (
            <div className="pb-4">
              <ResourceLinks scope={{ assignmentId: asg.id, courseCode: defaultCourse || undefined }} compact />
            </div>
          )}
        </section>
      </div>

      {!hasOldNote && !fullScreen && (
        <NotesEditor
          assignment={asg}
          registerFlush={(f) => (flushNotes.current = f)}
          fullScreenButton={fullScreenButton}
          onFullScreen={() => {
            flushNotes.current();
            cameFromFullScreen.current = true;
            setFullScreen(true);
          }}
        />
      )}

      <AssignmentModal isOpen={editing} onClose={() => setEditing(false)} assignmentToEdit={asg} />
      {fullScreen && <WritingSpace assignment={asg} onClose={() => setFullScreen(false)} />}
      {noteDialogOpen && (
        <NoteDialog
          key={noteOpen?.id ?? `new-task-note-${asg.id}`}
          note={activeNote}
          defaultCourse={activeNote ? undefined : defaultCourse}
          defaultTitle={activeNote ? undefined : `${asg.title} — Notes`}
          onClose={() => setNoteOpen(null)}
          onSave={(data, nid) => {
            if (!nid) {
              const created = addNote(data);
              linkNoteToTask(asg.id, created);
              return created;
            }
            updateNote(nid, data);
            return nid;
          }}
          onDelete={async (n) => {
            if (!(await confirmAction({ title: 'Delete this note?', body: 'This cannot be undone.', confirmLabel: 'Delete note' }))) return;
            deleteFilesForNote(n.id).catch(() => undefined);
            dropCachedNoteFiles(n.id);
            deleteNote(n.id);
            setNoteOpen(null);
          }}
          onTogglePin={(n) => {
            updateNote(n.id, { pinned: !n.pinned }, { touch: false });
          }}
        />
      )}
    </div>
  );
};

/** The task's inline writing scratchpad: folded/clamped when long so you aren't hit with 4,000 words unless you open/edit them. */
const NotesEditor: React.FC<{
  assignment: Assignment;
  registerFlush: (f: () => void) => void;
  onFullScreen: () => void;
  fullScreenButton: React.RefObject<HTMLButtonElement | null>;
}> = ({ assignment, registerFlush, fullScreenButton, onFullScreen }) => {
  const { text, change, flush, status, wordCount } = useDraftText(assignment.id);
  const boxId = useId();
  useEffect(() => registerFlush(flush), [flush, registerFlush]);
  const [editingInline, setEditingInline] = useState(() => text.trim().length < 600);
  const [folded, setFolded] = useState(false);
  const readMins = readTimeMinutes(text);

  if (!editingInline && text.trim().length > 0) {
    return (
      <section aria-labelledby={`${boxId}-h`} className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            aria-expanded={!folded}
            onClick={() => setFolded((f) => !f)}
            className="inline-flex items-center gap-2 min-h-[44px] text-left cursor-pointer"
          >
            <ChevronRight className={`h-4 w-4 shrink-0 text-zinc-500 motion-safe:transition-transform ${!folded ? 'rotate-90' : ''}`} aria-hidden="true" />
            <h2 id={`${boxId}-h`} className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Notes
            </h2>
            <span data-testid="notes-status" className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
              {status === 'saving' ? 'Saving…' : 'Saved'} · {wordCount} {wordCount === 1 ? 'word' : 'words'} · {readMins} min read
            </span>
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setEditingInline(true)} className={button}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit notes
            </button>
            <button type="button" ref={fullScreenButton} onClick={onFullScreen} className={button}>
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
              Full screen
            </button>
          </div>
        </div>
        {!folded && (
          <div
            onClick={() => setEditingInline(true)}
            title="Tap to edit notes"
            className="relative max-h-36 overflow-hidden cursor-text"
          >
            <MiniMarkdown text={text} />
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-surface-light dark:from-surface-dark to-transparent" />
          </div>
        )}
      </section>
    );
  }

  return (
    <section aria-labelledby={`${boxId}-h`} className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`${boxId}-h`} className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Notes
        </h2>
        <div className="flex items-center gap-3">
          <p aria-live="polite" data-testid="notes-status" className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
            {status === 'saving' ? 'Saving…' : 'Saved'} · {wordCount} {wordCount === 1 ? 'word' : 'words'}
          </p>
          {text.trim().length > 0 && (
            <button
              type="button"
              onClick={() => {
                flush();
                setEditingInline(false);
              }}
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300 underline-offset-2 hover:underline cursor-pointer"
            >
              Collapse
            </button>
          )}
        </div>
      </div>
      <WritingEditor
        id={boxId}
        label="Notes"
        hideLabel
        scrollBody
        text={text}
        onChange={change}
        maxLength={MAX_DRAFT_BODY}
        placeholder="What the lecturer said, page numbers, your draft. Use the buttons above for headings, bold, italic, lists and recall Q&A."
        exportTitle={assignment.title}
        onBeforeExport={flush}
        toolbarExtra={
          <button type="button" ref={fullScreenButton} onClick={onFullScreen} className={button}>
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
            Full screen
          </button>
        }
      />
    </section>
  );
};
