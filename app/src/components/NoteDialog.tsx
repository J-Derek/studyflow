import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CoursePicker } from './CoursePicker';
import { ArrowLeft, ArrowUp, BookOpen, Link2, Maximize2, Minimize2, Paperclip, Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
import type { Note } from '../types';
import { useDialog } from '../lib/useDialog';
import { extractHeadings, NOTE_FORMAT, toggleChecklistItem } from '../utils/miniMarkdown';
import { ExportButtons } from './ExportButtons';
import { MiniMarkdown } from './MiniMarkdown';
import { WritingEditor } from './WritingEditor';
import { readTimeMinutes, wordCountOf } from '../utils/wordCount';
import { NoteAttachments } from './NoteAttachments';
import { useFilesSummary } from '../lib/filesCache';
import { ResourceLinks } from './ResourceLinks';
import { useResourceLinks } from '../utils/courseLinks';
import { SheetHandle } from './SheetHandle';
import { SplitStudyPane, type SplitStudyTarget } from './SplitStudyPane';

export const NOTE_TITLE_MAX = 120;
export const NOTE_BODY_MAX = 15000;
const COURSE_MAX = 50;
// Typing is saved this long after the last key, like a task's notes.
const AUTOSAVE_MS = 1000;

type Draft = { title: string; body: string; course: string; pinned: boolean };

interface NoteDialogProps {
  /** The note to show, or null to write a new one. */
  note: Note | null;
  /** Pre-filled course when creating a new note from a course or task page. */
  defaultCourse?: string;
  /** Pre-filled title when creating a new note from a task page. */
  defaultTitle?: string;
  /** Saves the draft. `id` is null for a note not saved yet; returns the note's id, so later saves update that note. */
  onSave: (data: Draft, id: string | null) => string;
  onDelete: (note: Note) => void;
  onTogglePin: (note: Note) => void;
  onShare?: (note: Note) => void;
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

// An empty new note is never saved: nothing is written until there is a title or some text.
const isBlank = (d: Draft) => d.title.trim() === '' && d.body.trim() === '';

const WIDE_KEY = 'studyflow_note_wide';

function readWide(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(WIDE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Unified full-screen note & revision sheet:
 * - Tapping anywhere on a note's text (outside links, checkboxes, or Q&A recall toggles) immediately opens live WYSIWYG editing,
 *   matching WritingSpace so students never hit a locked wall.
 * - Reader/Quiz mode supports interactive checklists, collapsible Recall Q&A self-testing, and Contents jump links.
 * - On desktop (lg+), attached PDFs or YouTube lecture videos can open side-by-side with the live editor.
 */
export const NoteDialog: React.FC<NoteDialogProps> = ({
  note,
  defaultCourse,
  defaultTitle,
  onSave,
  onDelete,
  onTogglePin,
  onShare,
  onClose
}) => {
  const [mode, setMode] = useState<'view' | 'edit'>(note ? 'view' : 'edit');
  const [draft, setDraft] = useState<Draft>(() => ({
    title: note?.title ?? defaultTitle ?? '',
    body: note?.body ?? '',
    course: note?.course ?? defaultCourse ?? '',
    pinned: note?.pinned ?? false
  }));
  const [saving, setSaving] = useState(false);
  const [wide, setWide] = useState<boolean>(readWide);
  const [filesOpen, setFilesOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const [splitTarget, setSplitTarget] = useState<SplitStudyTarget | null>(null);
  const [savedId, setSavedId] = useState<string | null>(note?.id ?? null);

  const filesSummary = useFilesSummary(savedId ? [savedId] : []);
  const noteLinks = useResourceLinks(savedId ? { noteId: savedId } : {});

  const toggleWide = () => {
    setWide((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(WIDE_KEY, next ? '1' : '0');
      } catch {
        /* ignore storage blocks */
      }
      return next;
    });
  };
  const latest = useRef(draft);
  const idRef = useRef<string | null>(note?.id ?? null);
  const savedRef = useRef(JSON.stringify(draft));
  const onSaveRef = useRef(onSave);
  useEffect(() => {
    onSaveRef.current = onSave;
  });
  const timer = useRef<number | undefined>(undefined);

  // Writes the draft if it changed since the last save. Refs only, so the unmount and page-leave listeners can call it safely.
  const flush = () => {
    window.clearTimeout(timer.current);
    const next = latest.current;
    const snapshot = JSON.stringify(next);
    if (snapshot === savedRef.current || (idRef.current === null && isBlank(next))) return setSaving(false);
    idRef.current = onSaveRef.current(next, idRef.current);
    setSavedId(idRef.current);
    savedRef.current = snapshot;
    setSaving(false);
  };

  const edit = (changes: Partial<Draft>) => {
    latest.current = { ...latest.current, ...changes };
    setDraft(latest.current);
    setSaving(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, AUTOSAVE_MS);
  };

  // Ticking a checklist item in View mode updates the note body and saves through the same autosave timer.
  const handleToggleCheck = (index: number) => {
    const nextBody = toggleChecklistItem(latest.current.body, index);
    if (nextBody !== latest.current.body) edit({ body: nextBody });
  };

  // Leaving the page (tab hidden, navigating away, closing the dialog) never loses the last second of typing.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  // Done (and Back, and Escape) save what is there, then go back to reading an existing note or close a new one.
  const requestClose = () => {
    flush();
    if (note && mode === 'edit') return setMode('view');
    onClose();
  };
  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;
  useEffect(() => {
    window.history.pushState({ noteDialog: true }, '');
    const onPop = () => requestCloseRef.current();
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const dialogRef = useDialog(true, requestClose);
  const [showTop, setShowTop] = useState(false);
  const scrollBehavior = (): ScrollBehavior =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const scrollToTop = () => dialogRef.current?.scrollTo({ top: 0, behavior: scrollBehavior() });
  const viewWords = wordCountOf(draft.body);
  const readMins = readTimeMinutes(draft.body);
  const headings = mode === 'view' && draft.body ? extractHeadings(draft.body, NOTE_FORMAT) : [];
  const hasRecallBlocks = /(?:^|\n)(?:>|\?:)\s+.+?\s*::\s*.+/.test(draft.body);

  const handleBodyClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('a, button, input, label, summary, details')) return;
    const sel = typeof window !== 'undefined' ? window.getSelection() : null;
    if (sel && sel.toString().trim().length > 0) return;
    setMode('edit');
  };

  const openPdfBeside = (pdf: { name: string; blob: Blob }) => {
    setSplitTarget({ kind: 'pdf', name: pdf.name, blob: pdf.blob });
    setMode('edit');
  };

  const openVideoBeside = (video: { title: string; youtubeId: string }) => {
    setSplitTarget({ kind: 'youtube', title: video.title, youtubeId: video.youtubeId });
    setMode('edit');
  };

  const wideButton = (
    <button
      type="button"
      onClick={toggleWide}
      aria-pressed={wide || !!splitTarget}
      aria-label={wide ? 'Standard width' : 'Full width'}
      title={wide ? 'Standard width' : 'Full width'}
      className={`hidden md:inline-flex ${barButton} border border-zinc-300 dark:border-zinc-600`}
    >
      {wide ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
      <span className="hidden lg:inline">{wide ? 'Standard' : 'Full width'}</span>
    </button>
  );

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
        {wideButton}
        <ExportButtons
          variant="menu"
          title={draft.title || note.title || 'Note'}
          text={draft.body}
          format={NOTE_FORMAT}
          onBeforeExport={flush}
          onShare={onShare ? () => onShare(note) : undefined}
          shared={!!note.shareId}
        />
        <button type="button" onClick={() => onDelete(note)} className={`${barButton} text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30`}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </>
    ) : (
      <>
        <span role="status" className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums" data-testid="note-status">
          {saving ? 'Saving…' : 'Saved'}
          {viewWords > 0 ? ` · ${viewWords} ${viewWords === 1 ? 'word' : 'words'}` : ''}
        </span>
        {note && hasRecallBlocks && (
          <button
            type="button"
            onClick={() => {
              flush();
              setMode('view');
            }}
            className={`${barButton} border border-zinc-300 dark:border-zinc-600`}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Quiz view</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => edit({ pinned: !draft.pinned })}
          aria-pressed={draft.pinned}
          aria-label={draft.pinned ? 'Unpin' : 'Pin to top'}
          title={draft.pinned ? 'Unpin' : 'Pin to top'}
          className={`${barButton} border ${draft.pinned ? 'border-blue-500 text-blue-600 dark:text-blue-400' : 'border-zinc-300 dark:border-zinc-600'}`}
        >
          {draft.pinned ? <PinOff className="h-4 w-4" aria-hidden="true" /> : <Pin className="h-4 w-4" aria-hidden="true" />}
        </button>
        {wideButton}
        <span className="hidden sm:inline-flex">
          <ExportButtons
            variant="menu"
            title={draft.title || 'Note'}
            text={draft.body}
            format={NOTE_FORMAT}
            onBeforeExport={flush}
            onShare={note && onShare ? () => onShare(note) : undefined}
            shared={!!note?.shareId}
          />
        </span>
        <button type="button" onClick={requestClose} className="min-h-[44px] px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer">
          Done
        </button>
      </>
    );

  const containerWidth = wide || splitTarget ? 'max-w-none' : 'max-w-5xl';

  const editorOrReader = (
    <div className="space-y-4 min-w-0">
      <h2
        id="note-dialog-title"
        className={mode === 'edit' ? 'sr-only' : 'text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 break-words'}
      >
        {mode === 'edit' ? (note ? 'Edit note' : 'New note') : draft.title || note?.title}
      </h2>

      {mode === 'view' && note ? (
        <>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            {draft.course ? `${draft.course} · ` : ''}
            {viewWords > 0 ? `${viewWords} words · ${readMins} min read · ` : ''}
            Edited {formatDate(note.editedAt)} · Tap text to edit
          </p>
          {headings.length >= 2 && (
            <details data-testid="note-contents" className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/80 dark:bg-zinc-900/50 px-3.5 py-1.5">
              <summary className="min-h-[44px] flex items-center text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-300 cursor-pointer">
                Contents ({headings.length})
              </summary>
              <ul className="pb-2 space-y-0.5">
                {headings.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={() => document.getElementById(h.id)?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })}
                      className={`w-full min-h-[44px] text-left text-sm text-zinc-800 dark:text-zinc-200 hover:text-blue-700 dark:hover:text-blue-300 underline-offset-2 hover:underline cursor-pointer ${
                        h.level === 2 ? 'pl-3' : h.level === 3 ? 'pl-6' : ''
                      }`}
                    >
                      {h.text}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <div
            onClick={handleBodyClick}
            title="Tap anywhere to edit"
            className="rounded-xl p-2 -mx-2 hover:bg-zinc-100/50 dark:hover:bg-zinc-900/40 transition-colors cursor-text space-y-3"
          >
            {draft.body ? (
              <MiniMarkdown text={draft.body} format={NOTE_FORMAT} headingIds={headings.map((h) => h.id)} onToggleCheck={handleToggleCheck} />
            ) : (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">Tap here to start writing…</p>
            )}
          </div>
          <NoteAttachments noteId={note.id} onOpenBeside={openPdfBeside} />
          <section aria-label="Links and videos" className="space-y-2 pt-2 border-t border-zinc-200/70 dark:border-zinc-800/70">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">
              Links & videos {noteLinks.length > 0 ? `· ${noteLinks.length}` : ''}
            </h3>
            <ResourceLinks scope={{ noteId: note.id, courseCode: draft.course || undefined }} onWatchBeside={openVideoBeside} compact />
          </section>
          {showTop && (
            <button
              type="button"
              onClick={scrollToTop}
              className="fixed bottom-5 right-5 z-20 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full border border-zinc-300 dark:border-zinc-600 bg-surface-light/95 dark:bg-surface-dark/95 text-sm font-medium text-zinc-900 dark:text-zinc-100 shadow-lg backdrop-blur-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
              <span>Top</span>
            </button>
          )}
        </>
      ) : (
        <div className="space-y-3">
          <div>
            <label htmlFor="note-title" className="sr-only">
              Title
            </label>
            <input
              id="note-title"
              value={draft.title}
              maxLength={NOTE_TITLE_MAX}
              placeholder="Note title…"
              onChange={(e) => edit({ title: e.target.value })}
              className="w-full min-h-[44px] bg-transparent border-b border-zinc-200 dark:border-zinc-800 pb-1.5 text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
              autoFocus={!note}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-[12rem] flex-1 max-w-xs">
              <label htmlFor="note-course" className="sr-only">
                Course (optional)
              </label>
              <CoursePicker
                id="note-course"
                value={draft.course}
                onChange={(course) => edit({ course })}
                maxLength={COURSE_MAX}
                className={`${field} !min-h-[44px] !py-1.5 text-xs`}
              />
            </div>

            {savedId && (
              <>
                <button
                  type="button"
                  aria-expanded={filesOpen}
                  onClick={() => setFilesOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{filesOpen ? 'Hide files' : filesSummary.label ? `Files · ${filesSummary.label}` : 'Files'}</span>
                </button>
                <button
                  type="button"
                  aria-expanded={linksOpen}
                  onClick={() => setLinksOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{linksOpen ? 'Hide links' : noteLinks.length > 0 ? `Links & videos · ${noteLinks.length}` : 'Links & videos'}</span>
                </button>
              </>
            )}
          </div>

          {savedId && filesOpen && (
            <div className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 p-3">
              <NoteAttachments noteId={savedId} onOpenBeside={openPdfBeside} />
            </div>
          )}

          {savedId && linksOpen && (
            <div className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 p-3">
              <ResourceLinks scope={{ noteId: savedId, courseCode: draft.course || undefined }} onWatchBeside={openVideoBeside} compact />
            </div>
          )}

          <WritingEditor
            id="note-body"
            label="Note"
            hideLabel
            hideExport
            stickyToolbar
            autoFocus={mode === 'edit' && !!note}
            text={draft.body}
            onChange={(next) => edit({ body: next.slice(0, NOTE_BODY_MAX) })}
            maxLength={NOTE_BODY_MAX}
            placeholder="Write here. Use the buttons for headings, bold, italic, lists, checklists and recall Q&A."
            format={NOTE_FORMAT}
            exportTitle={draft.title || 'Note'}
            footer={
              <p className="pt-1.5 text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                {wordCountOf(draft.body)} {wordCountOf(draft.body) === 1 ? 'word' : 'words'}
                {draft.body.length > NOTE_BODY_MAX * 0.8 ? ` · ${draft.body.length.toLocaleString()} of ${NOTE_BODY_MAX.toLocaleString()} characters` : ''}
              </p>
            }
          />
        </div>
      )}
    </div>
  );

  const node = (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-dialog-title"
      data-fullpage="true"
      onScroll={(e) => setShowTop(e.currentTarget.scrollTop > 320)}
      className="fixed inset-0 z-50 overflow-y-auto bg-surface-light dark:bg-surface-dark"
    >
      <header className="sticky top-0 z-20 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur-xs border-b border-zinc-200 dark:border-zinc-800">
        <SheetHandle containerRef={dialogRef} onDismiss={requestClose} />
        <div className={`mx-auto ${containerWidth} flex flex-wrap items-center justify-between gap-1 px-2 sm:px-6 pb-1`}>
          <button type="button" onClick={requestClose} className={`${barButton} -ml-1`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>
          <div className="flex flex-wrap items-center justify-end gap-1">{actions}</div>
        </div>
      </header>

      <div className={`mx-auto w-full ${containerWidth} p-4 sm:p-6 md:px-8`}>
        {splitTarget ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <SplitStudyPane target={splitTarget} onClose={() => setSplitTarget(null)} />
            {editorOrReader}
          </div>
        ) : (
          editorOrReader
        )}
      </div>
    </div>
  );
  // Drawn on the document body, so no animated parent can shift or clip the page.
  return createPortal(node, document.body);
};
