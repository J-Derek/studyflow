import React, { useEffect, useState } from 'react';
import { MiniMarkdown } from '../components/MiniMarkdown';
import { LEGAL_LINKS } from '../components/LegalFooter';
import { LEGAL_TABS, getPathFromTab, useStudyFlowStore, type LegalTab } from '../store/studyFlowStore';

/** Each page's text is its own small file, fetched only when that page is opened. */
const LOADERS: Record<LegalTab, () => Promise<{ default: string }>> = {
  privacy: () => import('../legal/privacy.md?raw'),
  terms: () => import('../legal/terms.md?raw'),
  children: () => import('../legal/children.md?raw'),
  storage: () => import('../legal/storage.md?raw'),
  accessibility: () => import('../legal/accessibility.md?raw')
};

/**
 * The rules pages. They carry a visible notice because they are drafts: written in plain words from the app's real behaviour, not yet
 * checked by a lawyer (see docs/COMPLIANCE.md).
 */
export const LegalPage: React.FC<{ doc: LegalTab }> = ({ doc }) => {
  const [text, setText] = useState<{ doc: LegalTab; body: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const setActiveTab = useStudyFlowStore((s) => s.setActiveTab);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    LOADERS[doc]()
      .then((m) => alive && setText({ doc, body: m.default }))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [doc]);

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-10">
      <nav aria-label="Legal pages" className="flex flex-wrap gap-2">
        {LEGAL_TABS.map((tab) => {
          const current = tab === doc;
          return (
            <a
              key={tab}
              href={getPathFromTab(tab)}
              aria-current={current ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                setActiveTab(tab);
                window.scrollTo({ top: 0 });
              }}
              className={`inline-flex items-center min-h-[44px] px-3 rounded-lg border text-sm font-medium ${
                current
                  ? 'border-blue-500/80 bg-blue-50/50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100'
                  : 'border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
            >
              {LEGAL_LINKS.find((l) => l.tab === tab)?.label}
            </a>
          );
        })}
      </nav>
      <article data-testid="legal-page" data-doc={doc} className="space-y-4">

      {failed ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">This page could not be loaded. Check your connection and try again.</p>
      ) : text && text.doc === doc ? (
        <MiniMarkdown text={text.body} />
      ) : (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Loading…</p>
      )}
      <p data-testid="legal-draft-notice" className="border-t border-zinc-200/70 dark:border-zinc-800/70 pt-3 text-xs text-zinc-600 dark:text-zinc-400">
        Draft: written in plain words from what the app really does. It has not been checked by a lawyer yet and is not legal advice.
      </p>
    </article>
    </div>
  );
};
