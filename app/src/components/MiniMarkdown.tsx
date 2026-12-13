import React from 'react';
import { parseMarkdown, spansText, type Block, type ParseOptions, type Span } from '../utils/miniMarkdown';
import { getTabFromPath, useStudyFlowStore, type NavigationTab, type LegalTab } from '../store/studyFlowStore';

function Spans({ spans }: { spans: Span[] }): React.ReactElement {
  const setActiveTab = useStudyFlowStore((s) => s.setActiveTab);
  return (
    <>
      {spans.map((s, i) => {
        if (s.kind === 'text') return <React.Fragment key={i}>{s.text}</React.Fragment>;
        if (s.kind === 'bold') return <strong key={i}><Spans spans={s.children} /></strong>;
        if (s.kind === 'italic') return <em key={i}><Spans spans={s.children} /></em>;
        const inApp = s.href.startsWith('/');
        const tab = inApp ? getTabFromPath(s.href) : null;
        return (
          <a
            key={i}
            href={s.href}
            className="text-blue-700 dark:text-blue-300 underline underline-offset-2 hover:text-blue-900 dark:hover:text-blue-100 [overflow-wrap:anywhere]"
            {...(inApp ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
            onClick={(e) => {
              // An address inside the app opens without reloading the page.
              if (tab && tab !== 'notfound' && tab !== 'shared') {
                e.preventDefault();
                setActiveTab(tab as NavigationTab | LegalTab);
                window.scrollTo({ top: 0 });
              }
            }}
          >
            <Spans spans={s.children} />
          </a>
        );
      })}
    </>
  );
}

const HEADING = {
  1: 'font-display text-2xl font-semibold text-zinc-900 dark:text-zinc-50',
  2: 'font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50 mt-6',
  3: 'font-semibold text-zinc-900 dark:text-zinc-50 mt-4'
} as const;

function BlockView({
  block,
  headingId,
  checkOffset = 0,
  onToggleCheck
}: {
  block: Block;
  headingId?: string;
  checkOffset?: number;
  onToggleCheck?: (index: number) => void;
}): React.ReactElement {
  if (block.kind === 'heading') {
    const Tag = `h${block.level}` as 'h1' | 'h2' | 'h3';
    return (
      <Tag id={headingId} className={`${HEADING[block.level]} scroll-mt-16`}>
        <Spans spans={block.spans} />
      </Tag>
    );
  }
  if (block.kind === 'paragraph') {
    return <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 whitespace-pre-line [overflow-wrap:anywhere]"><Spans spans={block.spans} /></p>;
  }
  if (block.kind === 'recall') {
    return (
      <details
        data-testid="recall-toggle"
        className="group rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/50 px-3.5 py-1.5"
      >
        <summary className="min-h-[44px] flex items-center justify-between gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100 cursor-pointer">
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300 mr-2">Q</span>
            <Spans spans={block.question} />
          </span>
          <span className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400 group-open:hidden">Reveal</span>
          <span className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400 hidden group-open:inline">Hide</span>
        </summary>
        <div className="pt-1 pb-2.5 border-t border-zinc-200/70 dark:border-zinc-800/70 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 [overflow-wrap:anywhere]">
          <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 mr-2">A</span>
          <Spans spans={block.answer} />
        </div>
      </details>
    );
  }
  if (block.kind === 'checklist') {
    return (
      <ul className="space-y-1 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
        {block.items.map((item, i) => {
          const idx = checkOffset + i;
          return (
            <li key={i}>
              {onToggleCheck ? (
                <label className="flex items-start gap-2.5 min-h-[44px] py-1.5 px-1 -mx-1 rounded-md hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => onToggleCheck(idx)}
                    className="mt-1 h-4 w-4 shrink-0 rounded border-zinc-400 dark:border-zinc-500 text-blue-600 cursor-pointer"
                  />
                  <span className={`min-w-0 [overflow-wrap:anywhere] ${item.checked ? 'line-through text-zinc-500 dark:text-zinc-400' : ''}`}>
                    <Spans spans={item.spans} />
                  </span>
                </label>
              ) : (
                <div className="flex items-start gap-2 py-0.5">
                  <span aria-hidden="true" className="select-none text-zinc-600 dark:text-zinc-400">
                    {item.checked ? '☑' : '☐'}
                  </span>
                  <span className="sr-only">{item.checked ? 'Checked: ' : 'Unchecked: '}</span>
                  <span className={`min-w-0 [overflow-wrap:anywhere] ${item.checked ? 'line-through text-zinc-500 dark:text-zinc-400' : ''}`}>
                    <Spans spans={item.spans} />
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    );
  }
  const List = block.ordered ? 'ol' : 'ul';
  return (
    <List className={`${block.ordered ? 'list-decimal' : 'list-disc'} pl-5 space-y-1.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300`}>
      {block.items.map((item, i) => (
        <li key={i}><Spans spans={item} /></li>
      ))}
    </List>
  );
}

/** Draws text written in the small Markdown subset (see utils/miniMarkdown). Nothing here is HTML from the text. */
export const MiniMarkdown: React.FC<{
  text: string;
  format?: ParseOptions;
  headingIds?: string[];
  onToggleCheck?: (index: number) => void;
}> = ({
  text,
  format,
  headingIds,
  onToggleCheck
}) => {
  const blocks = React.useMemo(() => parseMarkdown(text, format), [text, format]);
  let checkOffset = 0;
  let headingIndex = 0;
  return (
    <div className="space-y-3">
      {blocks.map((b, i) => {
        const offset = checkOffset;
        if (b.kind === 'checklist') checkOffset += b.items.length;
        let headingId: string | undefined;
        if (b.kind === 'heading' && spansText(b.spans).trim()) {
          headingId = headingIds?.[headingIndex];
          headingIndex += 1;
        }
        return <BlockView key={i} block={b} headingId={headingId} checkOffset={offset} onToggleCheck={onToggleCheck} />;
      })}
    </div>
  );
};
