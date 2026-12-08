import React, { useId, useRef } from 'react';
import { X } from 'lucide-react';
import type { Assignment } from '../types';
import { useDialog } from '../lib/useDialog';
import { MAX_DRAFT_BODY } from '../services/firestoreMappers';
import { useDraftText } from '../lib/useDraftText';
import { WritingEditor } from './WritingEditor';

/**
 * The full-screen view of an assignment's notes: the shared writing editor (formatting, preview, word count, export), with automatic
 * saving (one second after the student stops typing, and again when they close it). The text is kept like a note: on this device and
 * in the account. Formatting is a small Markdown subset (see utils/miniMarkdown); nothing the student types is ever treated as HTML.
 */
export const WritingSpace: React.FC<{ assignment: Assignment; onClose: () => void }> = ({ assignment, onClose }) => {
  const { text, change, flush, status, wordCount } = useDraftText(assignment.id);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();

  const close = () => {
    flush();
    onClose();
  };
  const dialogRef = useDialog(true, close);

  return (
    <div className="fixed inset-0 z-50 bg-surface-light dark:bg-surface-dark flex flex-col" data-testid="writing-space-wrap">
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} data-testid="writing-space" className="flex flex-col h-full min-h-0">
        <div className="flex items-center gap-2 px-3 md:px-5 py-2 border-b border-zinc-200 dark:border-zinc-800">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">Writing: {assignment.title}</h2>
            <p aria-live="polite" data-testid="draft-status" className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
              {status === 'saving' ? 'Saving…' : 'Saved'} · {wordCount} {wordCount === 1 ? 'word' : 'words'}
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close writing space"
            className="flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <WritingEditor
          id={`${titleId}-text`}
          label="Your writing"
          hideLabel
          text={text}
          onChange={change}
          maxLength={MAX_DRAFT_BODY}
          placeholder="Start writing. Use the buttons above for headings, bold, italic and lists."
          textRef={areaRef}
          exportTitle={assignment.title}
          onBeforeExport={flush}
          fill
          className="flex flex-col flex-1 min-h-0 px-3 md:px-5"
        />
      </div>
    </div>
  );
};
