import React, { useEffect, useId, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer, X } from 'lucide-react';
import { useDialog } from '../lib/useDialog';
import { SheetHandle } from './SheetHandle';

interface PdfPreviewModalProps {
  title: string;
  fileName: string;
  blob: Blob;
  onClose: () => void;
}

const btn =
  'inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer';

/**
 * In-app PDF preview sheet: shows the generated PDF document inside a blob iframe with one-tap Download PDF and Print actions.
 */
export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({ title, fileName, blob, onClose }) => {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useDialog(true, onClose);

  const blobUrl = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(blobUrl), [blobUrl]);

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = fileName;
    a.click();
  };

  const node = (
    <div className="fixed inset-0 z-[65] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        ref={(el) => {
          panelRef.current = el;
          (dialogRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="pdf-preview-modal"
        className="w-full sm:max-w-4xl h-[92vh] sm:h-[86vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-surface-light dark:bg-surface-dark shadow-2xl overflow-hidden"
      >
        <SheetHandle containerRef={panelRef} onDismiss={onClose} />
        <header className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 pb-2.5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              PDF preview: {title || 'Untitled'}
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 truncate">{fileName}</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => window.print()} className={btn}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF preview"
              title="Close PDF preview"
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 bg-zinc-100 dark:bg-zinc-950 p-2 sm:p-3 flex flex-col">
          <iframe
            title={`PDF preview: ${title || 'Untitled'}`}
            src={blobUrl}
            className="w-full flex-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white"
          />
        </div>
      </div>
    </div>
  );

  return createPortal(node, document.body);
};
