import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { FormatButtons } from './FormatToolbar';
import { ExportButtons } from './ExportButtons';
import { MiniMarkdown } from './MiniMarkdown';
import { useFormatting } from '../lib/useFormatting';
import { continueListOnEnter } from '../utils/markdownEdit';
import type { ParseOptions } from '../utils/miniMarkdown';

interface WritingEditorProps {
  /** The text box's id. */
  id: string;
  /** The text box's accessible name. */
  label: string;
  /** Keep the label for screen readers only (the surrounding page already names the box). */
  hideLabel?: boolean;
  text: string;
  /** Receives the new text; the caller clips it to its own limit and stores it. */
  onChange: (next: string) => void;
  maxLength: number;
  placeholder: string;
  textRef: React.RefObject<HTMLTextAreaElement | null>;
  /** Markdown options for the preview and the exports (notes keep line breaks and link bare addresses). */
  format?: ParseOptions;
  exportTitle: string;
  /** Runs before an export, so a pending autosave lands first. */
  onBeforeExport?: () => void;
  /** Shown under the text box: word count, limits, saving state. */
  footer?: React.ReactNode;
  /** Extra buttons at the end of the toolbar (for example Full screen). */
  toolbarExtra?: React.ReactNode;
  /** Fill the height of the parent (full-screen writing); otherwise the box sizes to its text, so the page is the only scroll. */
  fill?: boolean;
  /** Hide the Write/Preview split (e.g. NoteDialog switches straight to the formatted reader on Done). */
  hidePreview?: boolean;
  /** Hide Word/PDF buttons from the edit toolbar when they live in View mode. */
  hideExport?: boolean;
  className?: string;
}

/**
 * The one writing box for notes and assignments: formatting buttons, the text box, a live preview (tabs on a phone, side by side from
 * tablet width) and export to Word or PDF. It does not save anything itself: assignments autosave through useDraftText, and notes save
 * with their own Save button. Nothing the student types is ever treated as HTML.
 */
export const WritingEditor: React.FC<WritingEditorProps> = ({
  id,
  label,
  hideLabel,
  text,
  onChange,
  maxLength,
  placeholder,
  textRef,
  format,
  exportTitle,
  onBeforeExport,
  footer,
  toolbarExtra,
  fill,
  hidePreview = false,
  hideExport = false,
  className
}) => {
  const [mobileTab, setMobileTab] = useState<'write' | 'preview'>('write');
  const applyFormat = useFormatting(textRef, text, onChange);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const applyEnterContinuation = (e: { preventDefault: () => void }, el: HTMLTextAreaElement): boolean => {
    const out = continueListOnEnter(el.value, el.selectionStart, el.selectionEnd);
    if (!out) return false;
    e.preventDefault();
    flushSync(() => onChangeRef.current(out.text));
    el.setSelectionRange(out.start, out.end);
    return true;
  };

  // Android Chrome / Gboard often sends key="Unidentified" (keyCode 229) on keydown, so a native beforeinput listener catches soft Enter reliably.
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const onBeforeInput = (e: InputEvent) => {
      if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') {
        applyEnterContinuation(e, el);
      }
    };
    el.addEventListener('beforeinput', onBeforeInput);
    return () => el.removeEventListener('beforeinput', onBeforeInput);
  }, [textRef]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !e.nativeEvent.isComposing) {
      applyEnterContinuation(e, e.currentTarget);
    }
  };

  return (
    <div className={className ?? 'flex flex-col'}>
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-1 pb-1.5">
        <FormatButtons onFormat={applyFormat} />
        <span className="flex-1" />
        {!hideExport && <ExportButtons title={exportTitle} text={text} format={format} onBeforeExport={onBeforeExport} />}
        {toolbarExtra}
      </div>

      {/* On a phone the two halves are tabs; from tablet width they sit side by side */}
      {!hidePreview && (
        <div className="md:hidden flex gap-1 pt-2" role="group" aria-label="Show">
          {(['write', 'preview'] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={mobileTab === t}
              onClick={() => setMobileTab(t)}
              className={`flex-1 min-h-[44px] rounded-md text-sm font-medium capitalize cursor-pointer ${
                mobileTab === t ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <div className={`${fill ? 'flex-1 min-h-0 ' : ''}grid ${hidePreview ? 'grid-cols-1' : 'md:grid-cols-2 md:divide-x divide-zinc-200 dark:divide-zinc-800'} gap-0`}>
        <div className={`${hidePreview || mobileTab === 'write' ? 'flex' : 'hidden'} md:flex flex-col min-h-0 ${hidePreview ? 'pt-2' : 'pt-3 md:py-3 md:pr-3'}`}>
          <label htmlFor={id} className={hideLabel ? 'sr-only' : 'block pb-1 text-xs font-medium text-zinc-700 dark:text-zinc-300'}>
            {label}
          </label>
          <textarea
            id={id}
            ref={textRef}
            value={text}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={maxLength}
            spellCheck
            placeholder={placeholder}
            className={`${fill ? 'flex-1 min-h-[240px]' : hidePreview ? 'min-h-[52dvh]' : 'min-h-[320px]'} w-full resize-y rounded-lg border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-zinc-900 p-3.5 text-sm leading-relaxed text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500`}
          />
          {footer}
        </div>
        {!hidePreview && (
          <div className={`${mobileTab === 'preview' ? 'block' : 'hidden'} md:block overflow-y-auto min-h-0 pt-3 md:py-3 md:pl-3`} data-testid="draft-preview">
            {text.trim() === '' ? <p className="text-sm text-zinc-600 dark:text-zinc-400">The preview shows here as you write.</p> : <MiniMarkdown text={text} format={format} />}
          </div>
        )}
      </div>
    </div>
  );
};
