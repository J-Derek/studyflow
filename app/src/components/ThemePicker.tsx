import React from 'react';
import { Check } from 'lucide-react';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { LOOKS } from '../utils/themeTokens';
import type { ThemeMode } from '../utils/themePreference';
import { cn } from '../utils/formatters';

/** The five choices, in the order they are shown. Each has a one-line hint under its name. */
export const THEME_CHOICES: { mode: ThemeMode; name: string; hint: string }[] = [
  { mode: 'system', name: 'Device', hint: 'Matches your phone' },
  { mode: 'light', name: 'Light', hint: 'Clean and bright' },
  { mode: 'paper', name: 'Paper', hint: 'Warm cream page, easy in the sun' },
  { mode: 'dark', name: 'Dark', hint: 'Near black for dim rooms' },
  { mode: 'dusk', name: 'Dusk', hint: 'Soft blue, easy at night' },
];

/** A small preview: the look's page colour, a card on it and a line of text. Device shows Light and Dark side by side. */
const Swatch: React.FC<{ mode: ThemeMode }> = ({ mode }) => {
  const half = (look: 'light' | 'paper' | 'dark' | 'dusk') => {
    const l = LOOKS[look];
    return (
      <span className="flex-1 flex flex-col justify-center gap-0.5 px-1" style={{ background: l.canvas }}>
        <span className="h-1.5 rounded-sm" style={{ background: l.surface, border: `1px solid ${l.zinc[look === 'light' || look === 'paper' ? 300 : 700]}` }} />
        <span className="h-0.5 w-3/4 rounded-sm" style={{ background: l.zinc[look === 'light' || look === 'paper' ? 600 : 400] }} />
      </span>
    );
  };
  return (
    <span aria-hidden="true" className="flex h-7 w-10 shrink-0 overflow-hidden rounded-md border border-zinc-300 dark:border-zinc-600">
      {mode === 'system' ? <>{half('light')}{half('dark')}</> : half(mode)}
    </span>
  );
};

/** Light, Paper, Dark, Dusk or Device (follow the phone). The choice is kept on this device. Each button's name is its visible
 * name and hint ("Dark Near black for dim rooms"), so the accessible name matches what is on screen. */
export const ThemePicker: React.FC<{ className?: string }> = ({ className }) => {
  const { themeMode, setThemeMode } = useStudyFlowStore();
  return (
    <div role="group" aria-label="Theme" className={cn('flex flex-col gap-0.5', className)}>
      {THEME_CHOICES.map(({ mode, name, hint }) => {
        const on = themeMode === mode;
        return (
          <button
            key={mode}
            type="button"
            aria-pressed={on}
            onClick={() => setThemeMode(mode)}
            className={cn(
              'flex items-center gap-2.5 px-2 min-h-[44px] rounded-lg text-left transition-colors cursor-pointer',
              on ? 'bg-zinc-100 dark:bg-zinc-800' : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
            )}
          >
            <Swatch mode={mode} />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium text-zinc-900 dark:text-zinc-100">{name}</span>
              <span className="block text-xs text-zinc-600 dark:text-zinc-400 truncate">{hint}</span>
            </span>
            {on && <Check className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
};
