import React, { useId, useState } from 'react';
import { Link2, Paperclip, X } from 'lucide-react';
import type { Assignment } from '../types';
import { useDialog } from '../lib/useDialog';
import { MAX_DRAFT_BODY } from '../services/firestoreMappers';
import { useDraftText } from '../lib/useDraftText';
import { WritingEditor } from './WritingEditor';
import { SheetHandle } from './SheetHandle';
import { NoteAttachments } from './NoteAttachments';
import { useFilesSummary } from '../lib/filesCache';
import { ResourceLinks } from './ResourceLinks';
import { useResourceLinks } from '../utils/courseLinks';
import { SplitStudyPane, type SplitStudyTarget } from './SplitStudyPane';

/**
 * Full-screen writing sheet for a task's notes: shares the same drag-down SheetHandle, Tiptap WYSIWYG canvas,
 * instant files drawer, YouTube/resource links drawer, and desktop Split-Screen Study View as NoteDialog.
 */
export const WritingSpace: React.FC<{ assignment: Assignment; onClose: () => void }> = ({ assignment, onClose }) => {
  const { text, change, flush, status, wordCount } = useDraftText(assignment.id);
  const titleId = useId();
  const [filesOpen, setFilesOpen] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  const [splitTarget, setSplitTarget] = useState<SplitStudyTarget | null>(null);

  const fileNoteId = `asg_${assignment.id}`;
  const filesSummary = useFilesSummary([fileNoteId]);
  const taskLinks = useResourceLinks({ assignmentId: assignment.id });

  const close = () => {
    flush();
    onClose();
  };
  const dialogRef = useDialog(true, close);

  return (
    <div className="fixed inset-0 z-50 bg-surface-light dark:bg-surface-dark flex flex-col" data-testid="writing-space-wrap">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} data-testid="writing-space" className="flex flex-col h-full min-h-0">
        <SheetHandle containerRef={dialogRef} onDismiss={close} />
        <div className="flex flex-wrap items-center gap-2 px-3 md:px-5 pb-2 border-b border-zinc-200 dark:border-zinc-800">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              Writing: {assignment.title}
            </h2>
            <p aria-live="polite" data-testid="draft-status" className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
              {status === 'saving' ? 'Saving…' : 'Saved'} · {wordCount} {wordCount === 1 ? 'word' : 'words'}
            </p>
          </div>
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
            <span>{linksOpen ? 'Hide links' : taskLinks.length > 0 ? `Links · ${taskLinks.length}` : 'Links'}</span>
          </button>
          <button
            type="button"
            onClick={close}
            aria-label="Close writing space"
            title="Close writing space"
            className="flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {(filesOpen || linksOpen) && (
          <div className="px-3 md:px-5 py-2.5 border-b border-zinc-200/80 dark:border-zinc-800/80 space-y-3 max-h-[38vh] overflow-y-auto">
            {filesOpen && (
              <NoteAttachments
                noteId={fileNoteId}
                onOpenBeside={(pdf) => setSplitTarget({ kind: 'pdf', name: pdf.name, blob: pdf.blob })}
              />
            )}
            {linksOpen && (
              <ResourceLinks
                scope={{ assignmentId: assignment.id, courseCode: assignment.course }}
                onWatchBeside={(v) => setSplitTarget({ kind: 'youtube', title: v.title, youtubeId: v.youtubeId })}
                compact
              />
            )}
          </div>
        )}

        {splitTarget ? (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-4 px-3 md:px-5 py-2">
            <SplitStudyPane target={splitTarget} onClose={() => setSplitTarget(null)} />
            <WritingEditor
              id={`${titleId}-text`}
              label="Your writing"
              hideLabel
              text={text}
              onChange={change}
              maxLength={MAX_DRAFT_BODY}
              placeholder="Start writing. Use the buttons above for headings, bold, italic, lists and recall Q&A."
              exportTitle={assignment.title}
              onBeforeExport={flush}
              fill
              className="flex flex-col flex-1 min-h-0"
            />
          </div>
        ) : (
          <WritingEditor
            id={`${titleId}-text`}
            label="Your writing"
            hideLabel
            text={text}
            onChange={change}
            maxLength={MAX_DRAFT_BODY}
            placeholder="Start writing. Use the buttons above for headings, bold, italic, lists and recall Q&A."
            exportTitle={assignment.title}
            onBeforeExport={flush}
            fill
            className="flex flex-col flex-1 min-h-0 px-3 md:px-5"
          />
        )}
      </div>
    </div>
  );
};
