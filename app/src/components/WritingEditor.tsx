import React, { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { FormatButtons } from './FormatToolbar';
import { ExportButtons } from './ExportButtons';
import type { FormatKind } from '../utils/markdownEdit';
import type { ParseOptions } from '../utils/miniMarkdown';
import { htmlToMarkdown, markdownToHtml } from '../utils/wysiwygMarkdown';

interface WritingEditorProps {
  /** The editor's id. */
  id: string;
  /** The editor's accessible name. */
  label: string;
  /** Keep the label for screen readers only (the surrounding page already names the box). */
  hideLabel?: boolean;
  text: string;
  /** Receives the new markdown text; the caller clips it to its own limit and stores it. */
  onChange: (next: string) => void;
  maxLength: number;
  placeholder: string;
  /** Legacy ref prop kept optional for callers. */
  textRef?: React.RefObject<HTMLTextAreaElement | null>;
  /** Focus the editor on mount (e.g. switching from Note View to Edit). */
  autoFocus?: boolean;
  /** Markdown options for parsing and exports (notes keep line breaks and link bare addresses). */
  format?: ParseOptions;
  exportTitle: string;
  /** Runs before an export, so a pending autosave lands first. */
  onBeforeExport?: () => void;
  /** Shown under the editor: word count, limits, saving state. */
  footer?: React.ReactNode;
  /** Extra buttons at the end of the toolbar (for example Full screen). */
  toolbarExtra?: React.ReactNode;
  /** Fill the height of the parent (full-screen writing); otherwise the box grows with its text. */
  fill?: boolean;
  /** Kept optional for callers; the editor is always single-pane WYSIWYG. */
  hidePreview?: boolean;
  /** Hide Word/PDF buttons from the edit toolbar when they live in View mode. */
  hideExport?: boolean;
  /** Pin the formatting toolbar while scrolling long notes. */
  stickyToolbar?: boolean;
  /** Cap inline editor height and scroll inside so long notes don't blow up surrounding pages. */
  scrollBody?: boolean;
  className?: string;
}

/**
 * Single-pane Tiptap WYSIWYG editor shared by Notes and Assignments.
 * Stores and emits the app's miniMarkdown subset so sync, shared notes, and Word/PDF exports stay unchanged.
 * Raw user text is always HTML-escaped through markdownToHtml before reaching ProseMirror.
 */
export const WritingEditor: React.FC<WritingEditorProps> = ({
  id,
  label,
  hideLabel,
  text,
  onChange,
  maxLength,
  placeholder,
  autoFocus = false,
  format,
  exportTitle,
  onBeforeExport,
  footer,
  toolbarExtra,
  fill,
  hideExport = false,
  stickyToolbar = false,
  scrollBody = false,
  className
}) => {
  const [, setTick] = useState(0);
  const lastEmitted = useRef(text);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        code: false
      }),
      TaskList,
      TaskItem.configure({ nested: false })
    ],
    content: markdownToHtml(text, format),
    autofocus: autoFocus ? 'start' : false,
    editorProps: {
      attributes: {
        id,
        role: 'textbox',
        'aria-label': label,
        'aria-multiline': 'true',
        spellcheck: 'true',
        class: `sf-prosemirror w-full outline-none p-3.5 text-sm leading-relaxed text-zinc-900 dark:text-zinc-100 ${
          fill ? 'min-h-[240px] h-full' : 'min-h-[320px]'
        }`
      }
    },
    onUpdate: ({ editor: ed }) => {
      const md = htmlToMarkdown(ed.getHTML()).slice(0, maxLength);
      lastEmitted.current = md;
      onChangeRef.current(md);
    },
    onTransaction: () => {
      setTick((n) => n + 1);
    }
  });

  // Sync external text changes (initial load, switching notes, or closing/reopening Full screen).
  useEffect(() => {
    if (!editor || text === lastEmitted.current) return;
    lastEmitted.current = text;
    editor.commands.setContent(markdownToHtml(text, format), { emitUpdate: false });
  }, [editor, text, format]);

  const applyFormat = (kind: FormatKind) => {
    if (!editor) return;
    const chain = editor.chain().focus();
    if (kind === 'heading') chain.toggleHeading({ level: 2 }).run();
    else if (kind === 'bold') chain.toggleBold().run();
    else if (kind === 'italic') chain.toggleItalic().run();
    else if (kind === 'bullet') chain.toggleBulletList().run();
    else if (kind === 'numbered') chain.toggleOrderedList().run();
    else if (kind === 'checklist') chain.toggleTaskList().run();
    else if (kind === 'recall') {
      const sel = editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, ' ').trim();
      const snippet = sel ? `> ${sel} :: Answer` : '> Question :: Answer';
      chain.insertContent(`<p>${snippet.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`).run();
    }
  };

  const active: Partial<Record<FormatKind, boolean>> = editor
    ? {
        heading: editor.isActive('heading', { level: 2 }),
        bold: editor.isActive('bold'),
        italic: editor.isActive('italic'),
        bullet: editor.isActive('bulletList'),
        numbered: editor.isActive('orderedList'),
        checklist: editor.isActive('taskList')
      }
    : {};

  const isEmpty = !text.trim() && (!editor || editor.isEmpty);

  return (
    <div className={className ?? 'flex flex-col'}>
      <div
        role="toolbar"
        aria-label="Formatting"
        className={`flex flex-wrap items-center gap-1 pb-1.5 ${
          stickyToolbar
            ? 'sticky top-[53px] z-10 bg-surface-light/95 dark:bg-surface-dark/95 backdrop-blur-xs pt-1.5 -mx-1 px-1 border-b border-zinc-200/80 dark:border-zinc-800/80'
            : ''
        }`}
      >
        <FormatButtons onFormat={applyFormat} active={active} />
        <span className="flex-1" />
        {!hideExport && <ExportButtons title={exportTitle} text={text} format={format} onBeforeExport={onBeforeExport} />}
        {toolbarExtra}
      </div>

      <div className={`${fill ? 'flex-1 min-h-0 ' : ''}flex flex-col pt-2`}>
        <label htmlFor={id} className={hideLabel ? 'sr-only' : 'block pb-1 text-xs font-medium text-zinc-700 dark:text-zinc-300'}>
          {label}
        </label>
        <div
          className={`sf-wysiwyg relative ${
            fill ? 'flex-1 min-h-[240px] overflow-y-auto' : scrollBody ? 'min-h-[240px] max-h-[55vh] overflow-y-auto' : 'min-h-[320px]'
          } w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-zinc-900 focus-within:ring-2 focus-within:ring-blue-500`}
        >
          {isEmpty && (
            <p aria-hidden="true" className="pointer-events-none absolute inset-x-3.5 top-3.5 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
              {placeholder}
            </p>
          )}
          <EditorContent editor={editor} className={fill ? 'h-full' : undefined} />
        </div>
        {footer}
      </div>
    </div>
  );
};
