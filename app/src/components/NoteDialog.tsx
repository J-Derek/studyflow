import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CoursePicker } from './CoursePicker';
import { ArrowLeft, Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
import type { Note } from '../types';
import { useDialog } from '../lib/useDialog';
import { NOTE_FORMAT } from '../utils/miniMarkdown';
import { ExportButtons } from './ExportButtons';
import { FormatButtons } from './FormatToolbar';
import { useFormatting } from '../lib/useFormatting';
import { MiniMarkdown } from './MiniMarkdown';
import { NoteAttachments } from './NoteAttachments';
import { NotePdfs } from './NotePdfs';

export const NOTE_TITLE_MAX = 120;
export const NOTE_BODY_MAX = 15000;
const COURSE_MAX = 50;

interface NoteDialogProps {
  /** The note to show, or null to write a new one. */
  note: Note | null;
  /** Pre-filled course when creating a new note from a course page. */
  defaultCourse?: string;
  /** `keepOpen` is true for an existing note: after Save it stays open in the reader view. */
  onSave: (data: { title: string; body: string; course: string; pinned: boolean }, keepOpen?: boolean) => void;
  onDelete: (note: Note) => void;
  onTogglePin: (note: Note) => void;
  onClose: () => void;
}

const field =
  'w-full min-h-[44px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-surface-light dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-blue-500';
const barButton =
  'min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer';

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

/**
 * A note as its own full-screen page: read it, edit it in place, keep its files. The actions bar stays at the top while you scroll.
 * A new note opens straight in the editor.
 */
export const NoteDialog: React.FC<NoteDialogProps> = ({ note, defaultCourse, onSave, onDelete, onTogglePin, onClose }) => {
  const [mode, setMode] = useState<'view' | 'edit'>(note ? 'view' : 'edit');
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [course, setCourse] = useState(note?.course ?? defaultCourse ?? '');
  const [pinned, setPinned] = useState(note?.pinned ?? false);
  const [askDiscard, setAskDiscard] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  // The same formatting buttons as the writing space for assignments.
  const format = useFormatting(bodyRef, body, (next) => setBody(next.slice(0, NOTE_BODY_MAX)));

  const dirty =
    mode === 'edit' && (title !== (note?.title ?? '') || body !== (note?.body ?? '') || course !== (note?.course ?? defaultCourse ?? '') || pinned !== (note?.pinned ?? false));
  const canSave = title.trim().length > 0 || body.trim().length > 0;

  // Back from editing an existing note returns to reading it, with the saved text. A new note closes.
  const leaveEdit = () => {
    if (!note || mode === 'view') return onClose();
    setTitle(note.title);
    setBody(note.body);
    setCourse(note.course);
    setPinned(note.pinned);
    setAskDiscard(false);
    setMode('view');
  };
  // Closing with unsaved changes asks first, so typed text is never lost by a stray tap or Escape.
  const requestClose = () => (dirty ? setAskDiscard(true) : leaveEdit());
  const dialogRef = useDialog(true, requestClose);
  // Edit from reading: the cursor goes into the text, so typing lands in the note.
  useEffect(() => {
    const el = bodyRef.current;
    if (mode === 'edit' && note && el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [mode, note]);

  const save = () => {
    if (!canSave) return;
    onSave({ title, body, course, pinned }, !!note);
    if (note) {
      setAskDiscard(false);
      setMode('view');
    }
  };

  const actions =
    mode === 'view' && note ? (
      <>
        <button type="button" onClick={() => setMode('edit')} className={`${barButton} bg-zinc-900 !text-white dark:!bg-zinc-100 dark:!text-zinc-900`}>
          <Pencil className="h-4 w-4" aria-hidden="true" />
          <span>Edit</span>
        </button>
        <button type="button" onClick={() => onTogglePin(note)} className={`${barButton} border border-zinc-300 dark:border-zinc-600`}>
          {note.pinned ? <PinOff className="h-4 w-4" aria-hidden="true" /> : <Pin className="h-4 w-4" aria-hidden="true" />}
          <span>{note.pinned ? 'Unpin' : 'Pin to top'}</span>
        </button>
        <ExportButtons title={note.title || 'Note'} text={note.body} format={NOTE_FORMAT} />
        <button type="button" onClick={() => onDelete(note)} className={`${barButton} text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30`}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </>
    ) : (
      <button
        type="button"
        onClick={save}
        disabled={!canSave}
        className="min-h-[44px] px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Save note
      </button>
    );

  const node = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-dialog-title"
      data-fullpage="true"
      className="fixed inset-0 z-50 overflow-y-auto bg-surface-light dark:bg-surface-dark"
    >
        <header className="sticky top-0 z-10 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur-xs border-b border-zinc-200 dark:border-zinc-800">
          <div className="mx-auto max-w-3xl flex flex-wrap items-center justify-between gap-1 px-2 sm:px-4 py-1">
            <button type="button" onClick={requestClose} className={`${barButton} -ml-1`}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{mode === 'edit' ? 'Cancel' : 'Back'}</span>
            </button>
            <div className="flex flex-wrap items-center justify-end gap-1">{actions}</div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-3xl space-y-4 p-4 sm:p-6 md:p-8">
          <h2 id="note-dialog-title" className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 break-words">
            {mode === 'edit' ? (note ? 'Edit note' : 'New note') : note?.title}
          </h2>

          {mode === 'view' && note ? (
            <>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {note.course ? `${note.course} · ` : ''}Edited {formatDate(note.editedAt)}
              </p>
              {note.body ? (
                <MiniMarkdown text={note.body} format={NOTE_FORMAT} />
              ) : (
                <p className="text-sm text-zinc-600 dark:text-zinc-400">This note has no text yet.</p>
              )}
              <NotePdfs noteId={note.id} />
              <NoteAttachments noteId={note.id} />
            </>
          ) : (
            <>
              <div className="space-y-1">
                <label htmlFor="note-title" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Title
                </label>
                <input
                  id="note-title"
                  value={title}
                  maxLength={NOTE_TITLE_MAX}
                  placeholder="e.g. Week 3: Contract law"
                  onChange={(e) => setTitle(e.target.value)}
                  className={field}
                  autoFocus={!note}
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="note-course" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Course (optional)
                </label>
                <CoursePicker id="note-course" value={course} onChange={setCourse} maxLength={COURSE_MAX} className={field} />
              </div>

              <label className="flex items-center gap-2 min-h-[44px] text-sm text-zinc-800 dark:text-zinc-200 cursor-pointer">
                <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="h-4 w-4" />
                <span>Pin to the top</span>
              </label>

              <div className="space-y-1">
                <label htmlFor="note-body" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Note
                </label>
                <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-1 -ml-1">
                  <FormatButtons onFormat={format} />
                </div>
                <textarea
                  id="note-body"
                  ref={bodyRef}
                  rows={12}
                  value={body}
                  maxLength={NOTE_BODY_MAX}
                  placeholder="Write here. Use the buttons for headings, bold, italic and lists. A link to slides or a reading becomes clickable when you view the note."
                  onChange={(e) => setBody(e.target.value)}
                  className={`${field} py-2 min-h-[50dvh] resize-y`}
                />
                {body.length > NOTE_BODY_MAX * 0.8 && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                    {body.length.toLocaleString()} of {NOTE_BODY_MAX.toLocaleString()} characters
                  </p>
                )}
              </div>

              {askDiscard && (
                <div role="alert" className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2">
                  <p className="text-sm text-amber-900 dark:text-amber-200">You have changes that are not saved. Throw them away?</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAskDiscard(false)}
                      className="min-h-[44px] px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer"
                    >
                      Keep editing
                    </button>
                    <button
                      type="button"
                      onClick={leaveEdit}
                      className="min-h-[44px] px-4 rounded-lg border border-rose-300 dark:border-rose-800 text-sm font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      Discard
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
    </div>
  );
  // Drawn on the document body, so no animated parent can shift or clip the page.
  return createPortal(node, document.body);
};
