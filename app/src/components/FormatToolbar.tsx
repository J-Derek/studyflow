import React from 'react';
import { Bold, CheckSquare, Heading2, HelpCircle, Italic, List, ListOrdered } from 'lucide-react';
import type { FormatKind } from '../utils/markdownEdit';

const TOOLS: { kind: FormatKind; label: string; Icon: typeof Bold }[] = [
  { kind: 'heading', label: 'Heading', Icon: Heading2 },
  { kind: 'bold', label: 'Bold', Icon: Bold },
  { kind: 'italic', label: 'Italic', Icon: Italic },
  { kind: 'bullet', label: 'Bulleted list', Icon: List },
  { kind: 'numbered', label: 'Numbered list', Icon: ListOrdered },
  { kind: 'checklist', label: 'Checklist', Icon: CheckSquare },
  { kind: 'recall', label: 'Recall Q&A', Icon: HelpCircle }
];

/** The heading, bold, italic and list buttons used by the shared WYSIWYG WritingEditor. */
export const FormatButtons: React.FC<{ onFormat: (kind: FormatKind) => void; active?: Partial<Record<FormatKind, boolean>> }> = ({
  onFormat,
  active
}) => (
  <>
    {TOOLS.map(({ kind, label, Icon }) => {
      const pressed = !!active?.[kind];
      return (
        <button
          key={kind}
          type="button"
          // Keeps the cursor (and a phone's keyboard) in the editor: a press must not move focus to the button.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onFormat(kind)}
          aria-label={label}
          aria-pressed={pressed}
          title={label}
          className={`flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md transition-colors cursor-pointer ${
            pressed
              ? 'bg-zinc-200 dark:bg-zinc-700 text-zinc-950 dark:text-white'
              : 'text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </button>
      );
    })}
  </>
);
