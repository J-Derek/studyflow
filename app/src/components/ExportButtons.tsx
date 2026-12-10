import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { FileDown, Link2, Loader2, Printer, Share2 } from 'lucide-react';
import type { ParseOptions } from '../utils/miniMarkdown';
import { MiniMarkdown } from './MiniMarkdown';
import { ActionMenu, type ActionMenuItem } from './ActionMenu';
import { PdfPreviewModal } from './PdfPreviewModal';

const button =
  'inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-md border border-zinc-300 dark:border-zinc-600 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-60 cursor-pointer';

interface ExportButtonsProps {
  title: string;
  text: string;
  /** How the text is read (notes keep line breaks and bare web addresses). */
  format?: ParseOptions;
  /** Called first, so what is typed is saved before it is exported. */
  onBeforeExport?: () => void;
  /** Group Share, Word and PDF into one Export menu (used on NoteDialog View mode). */
  variant?: 'buttons' | 'menu';
  onShare?: () => void;
  shared?: boolean;
}

/**
 * Export to Word (.docx) and to PDF (the browser's print dialog has "Save as PDF"), for assignment writing and for notes alike.
 * The page prints its own copy of the text (#print-root, see index.css): hidden on screen, the only thing shown when printing.
 */
export const ExportButtons: React.FC<ExportButtonsProps> = ({ title, text, format, onBeforeExport, variant = 'buttons', onShare, shared }) => {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{ blob: Blob; fileName: string } | null>(null);

  const exportWord = async () => {
    setError(null);
    setExporting(true);
    try {
      onBeforeExport?.();
      const m = await import('../lib/exportDocx');
      await m.downloadDocx(title, text, format);
    } catch {
      setError('Could not make the Word file. Try again, or use PDF.');
    } finally {
      setExporting(false);
    }
  };

  const exportPdf = async () => {
    setError(null);
    setExporting(true);
    try {
      onBeforeExport?.();
      const [{ buildPdf }, { fileNameFor }] = await Promise.all([import('../lib/exportPdf'), import('../lib/exportDocx')]);
      const blob = buildPdf(title, text, format);
      setPdfPreview({ blob, fileName: fileNameFor(title, 'pdf') });
    } catch {
      setError('Could not make the PDF file. Try printing instead.');
    } finally {
      setExporting(false);
    }
  };

  const menuItems: ActionMenuItem[] = [
    ...(onShare
      ? [
          {
            id: 'share',
            label: shared ? 'Shared by link' : 'Share by link',
            icon: <Link2 className="h-4 w-4" />,
            active: !!shared,
            onClick: onShare
          }
        ]
      : []),
    {
      id: 'word',
      label: exporting ? 'Making Word file…' : 'Word',
      icon: exporting ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <FileDown className="h-4 w-4" />,
      disabled: exporting,
      onClick: () => void exportWord()
    },
    {
      id: 'pdf',
      label: exporting ? 'Making PDF file…' : 'PDF',
      icon: <Printer className="h-4 w-4" />,
      disabled: exporting,
      onClick: () => void exportPdf()
    }
  ];

  return (
    <>
      {variant === 'menu' ? (
        <ActionMenu
          label="Export"
          text="Export"
          icon={<Share2 className="h-4 w-4" aria-hidden="true" />}
          buttonClassName="border border-zinc-300 dark:border-zinc-600"
          items={menuItems}
        />
      ) : (
        <>
          <button type="button" onClick={exportWord} disabled={exporting} className={button}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <FileDown className="h-4 w-4" aria-hidden="true" />}
            Word
          </button>
          <button type="button" onClick={() => void exportPdf()} disabled={exporting} className={button}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            PDF
          </button>
        </>
      )}
      {/* An alert is read out when it appears; it only takes a line of its own when there is something to say */}
      {error && (
        <span role="alert" className="basis-full py-1 text-xs text-red-700 dark:text-red-300">
          {error}
        </span>
      )}
      {pdfPreview && (
        <PdfPreviewModal
          title={title}
          fileName={pdfPreview.fileName}
          blob={pdfPreview.blob}
          onClose={() => setPdfPreview(null)}
        />
      )}
      {createPortal(
        <div id="print-root" data-testid="print-root">
          <h1 style={{ fontSize: '22pt', marginBottom: '12pt' }}>{title}</h1>
          <MiniMarkdown text={text} format={format} />
        </div>,
        document.body
      )}
    </>
  );
};
