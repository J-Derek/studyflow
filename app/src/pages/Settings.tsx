import React, { useState } from 'react';
import { Cloud } from 'lucide-react';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { ThemePicker } from '../components/ThemePicker';
import { LIMITS } from '../utils/limits';
import { PERIOD_LABELS, periodWord, periodWordCapital } from '../utils/periods';
import { GRADING_SCALES, SCALE_LABEL } from '../utils/gradingScale';
import type { GradingScale, PeriodLabel } from '../types';

const field =
  'w-full px-3 py-1.5 min-h-[44px] md:min-h-0 text-xs rounded-lg border border-zinc-300 dark:border-zinc-600 bg-surface-light dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-blue-500';
const label = 'block text-xs font-medium text-zinc-700 dark:text-zinc-300';
const section = 'rounded-xl border border-zinc-200 dark:border-zinc-800 bg-surface-light dark:bg-surface-dark p-4 space-y-3.5';
const heading = 'text-sm font-semibold text-zinc-900 dark:text-zinc-100';

/**
 * Settings: three sections, each setting in exactly one place. Appearance is kept on this device; the term and grading choices
 * belong to the account. Everything saves as it changes. Used by guests and signed-in students alike.
 */
export const SettingsPage: React.FC<{ onOpenBackup?: () => void }> = ({ onOpenBackup }) => {
  const user = useStudyFlowStore((s) => s.user);
  const updateUser = useStudyFlowStore((s) => s.updateUser);
  const isAnonymous = useStudyFlowStore((s) => s.isAnonymous);
  const word = periodWord(user.periodLabel);
  const [termName, setTermName] = useState(user.semester === 'Current Term' ? 'Current semester' : user.semester);

  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const known = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  const zone = user.timeZone ?? deviceZone;
  const zones = Array.from(new Set([...known, deviceZone, zone]));

  const start = user.semesterStart ?? '';
  const end = user.semesterEnd ?? '';
  const [endDraft, setEndDraft] = useState(end);
  const backwards = !!start && !!endDraft && endDraft < start;

  return (
    <div className="max-w-xl mx-auto w-full space-y-5 pb-16 md:pb-0">
      <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">Settings</h1>

      <section aria-labelledby="settings-appearance" className={section}>
        <h2 id="settings-appearance" className={heading}>Appearance</h2>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">Kept on this device.</p>
        <ThemePicker />
      </section>

      <section aria-labelledby="settings-term" className={section}>
        <h2 id="settings-term" className={heading}>Term and grades</h2>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">Saved as you change them. Your timetable, the calendar export and your grades use these.</p>

        <label className={label}>
          Current {word}
          <input
            type="text"
            value={termName}
            maxLength={LIMITS.profileSemester}
            onChange={(e) => setTermName(e.target.value)}
            onBlur={() => updateUser({ semester: termName.trim() || `Current ${word}` })}
            placeholder={`e.g. ${periodWordCapital(user.periodLabel)} 1, 2026`}
            className={`mt-1 ${field}`}
          />
        </label>
        <label className={label}>
          Your school calls it a
          <select
            value={user.periodLabel ?? 'semester'}
            onChange={(e) => updateUser({ periodLabel: e.target.value as PeriodLabel })}
            className={`mt-1 capitalize ${field}`}
          >
            {PERIOD_LABELS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={label}>
            {periodWordCapital(user.periodLabel)} starts
            <input
              type="date"
              value={start}
              onChange={(e) => updateUser({ semesterStart: e.target.value || undefined })}
              className={`mt-1 tabular-nums ${field}`}
            />
          </label>
          <label className={label}>
            {periodWordCapital(user.periodLabel)} ends
            <input
              type="date"
              value={endDraft}
              min={start || undefined}
              onChange={(e) => {
                setEndDraft(e.target.value);
                if (!start || !e.target.value || e.target.value >= start) updateUser({ semesterEnd: e.target.value || undefined });
              }}
              className={`mt-1 tabular-nums ${field}`}
            />
          </label>
        </div>
        {backwards && (
          <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300">The last day must be after the first day.</p>
        )}
        <label className={label}>
          How your university grades
          <select
            value={user.gradingScale ?? 'us4'}
            onChange={(e) => updateUser({ gradingScale: e.target.value as GradingScale })}
            className={`mt-1 ${field}`}
          >
            {GRADING_SCALES.map((s) => (
              <option key={s} value={s}>{SCALE_LABEL[s]}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          Time zone for calendar export
          <select value={zone} onChange={(e) => updateUser({ timeZone: e.target.value })} className={`mt-1 ${field}`}>
            {zones.map((z) => (
              <option key={z} value={z}>{z}</option>
            ))}
          </select>
        </label>
      </section>

      <section aria-labelledby="settings-account" className={section}>
        <h2 id="settings-account" className={heading}>Account and data</h2>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          {isAnonymous ? 'Sign in to keep your work safe across devices, or download a backup.' : 'Your sign-in, backup, new terms and deleting your account.'}
        </p>
        {onOpenBackup && (
          <button
            type="button"
            onClick={onOpenBackup}
            className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-lg border border-zinc-300 dark:border-zinc-600 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Cloud className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            {isAnonymous ? 'Sign in and backup' : 'Your account and backup'}
          </button>
        )}
      </section>
    </div>
  );
};
