import React from 'react';
import { DANGER_SOLID } from '../utils/dangerStyles';

/** "Select" in a page header, to delete several items at once. While selecting, the bar's Cancel takes its place. */
export const SelectToggle: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg border border-zinc-200 dark:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
  >
    Select
  </button>
);

/**
 * Covers a card while selecting: a tap anywhere on it ticks its box, and the card's own buttons (made inert by the page) cannot be reached.
 * The parent must be `relative`.
 */
export const SelectCheck: React.FC<{ label: string; checked: boolean; onChange: () => void; corner: 'left' | 'right' }> = ({ label, checked, onChange, corner }) => (
  <label
    className={`absolute inset-0 z-10 flex items-start cursor-pointer rounded-[inherit] ${corner === 'left' ? 'justify-start' : 'justify-end'} ${
      checked ? 'bg-blue-500/10 ring-2 ring-inset ring-blue-600 dark:ring-blue-400' : ''
    }`}
  >
    <span className="min-h-[44px] min-w-[44px] flex items-center justify-center">
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={onChange}
        className="h-5 w-5 rounded border-zinc-400 dark:border-zinc-500 text-blue-600 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      />
    </span>
  </label>
);

/** Shown only while selecting: master Select all / Clear all toggle, Cancel, and "Delete N" once something is ticked. */
export const SelectionBar: React.FC<{ count: number; total: number; onSelectAll: () => void; onClearAll?: () => void; onCancel: () => void; onDelete: () => void; onMarkDone?: () => void }> = ({
  count,
  total,
  onSelectAll,
  onClearAll,
  onCancel,
  onDelete,
  onMarkDone
}) => {
  const allSelected = total > 0 && count === total;
  const toggleAll = () => {
    if (allSelected && onClearAll) onClearAll();
    else onSelectAll();
  };
  return (
    <div
      role="toolbar"
      aria-label="Selection"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark px-3 py-2 shadow-2xs"
    >
      <label className="inline-flex items-center gap-2 min-h-[44px] pr-2 mr-auto cursor-pointer text-sm text-zinc-700 dark:text-zinc-300 tabular-nums">
        <input
          type="checkbox"
          aria-label={allSelected ? 'Deselect all' : 'Select all'}
          checked={allSelected}
          onChange={toggleAll}
          disabled={total === 0}
          className="h-4 w-4 rounded border-zinc-400 dark:border-zinc-500 text-blue-600 cursor-pointer"
        />
        <span role="status">{count} of {total} selected</span>
      </label>
      <button
        type="button"
        onClick={toggleAll}
        disabled={total === 0 || (allSelected && !onClearAll)}
        className="min-h-[44px] px-3 rounded-lg text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        {allSelected && onClearAll ? 'Clear all' : 'Select all'}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="min-h-[44px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
      >
        Cancel
      </button>
      {count >= 1 && onMarkDone && (
        <button
          type="button"
          onClick={onMarkDone}
          className="min-h-[44px] px-4 rounded-lg border border-zinc-300 dark:border-zinc-600 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
        >
          Mark done
        </button>
      )}
      {count >= 1 && (
        <button type="button" onClick={onDelete} className={`min-h-[44px] px-4 rounded-lg ${DANGER_SOLID} text-sm font-medium cursor-pointer`}>
          Delete {count}
        </button>
      )}
    </div>
  );
};
