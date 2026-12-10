import React, { useEffect, useMemo } from 'react';
import { Columns2, X } from 'lucide-react';

export type SplitStudyTarget =
  | { kind: 'pdf'; name: string; blob: Blob }
  | { kind: 'youtube'; title: string; youtubeId: string };

interface SplitStudyPaneProps {
  target: SplitStudyTarget;
  onClose: () => void;
}

/**
 * Desktop split-screen left study pane: holds an attached PDF (via blob iframe) or YouTube lecture (youtube-nocookie)
 * side-by-side with the live note editor so students never have to alt-tab while revising.
 */
export const SplitStudyPane: React.FC<SplitStudyPaneProps> = ({ target, onClose }) => {
  const pdfUrl = useMemo(() => (target.kind === 'pdf' ? URL.createObjectURL(target.blob) : null), [target]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const title = target.kind === 'pdf' ? target.name : target.title;

  return (
    <aside
      aria-label="Split-screen study reference"
      data-testid="split-study-pane"
      className="hidden lg:flex lg:flex-col h-[calc(100vh-7.5rem)] sticky top-16 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/80 overflow-hidden shadow-xs"
    >
      <div className="flex items-center justify-between gap-2 px-3.5 py-1.5 border-b border-zinc-200 dark:border-zinc-800 bg-surface-light dark:bg-surface-dark">
        <div className="flex items-center gap-2 min-w-0">
          <Columns2 className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">{title}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close split view"
          title="Close split view"
          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 min-h-0 bg-zinc-900">
        {target.kind === 'pdf' && pdfUrl ? (
          <iframe title={`Study PDF: ${target.name}`} src={pdfUrl} className="h-full w-full bg-white" />
        ) : target.kind === 'youtube' ? (
          <iframe
            title={`Study video: ${target.title}`}
            src={`https://www.youtube-nocookie.com/embed/${target.youtubeId}?rel=0`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full"
          />
        ) : null}
      </div>
    </aside>
  );
};
