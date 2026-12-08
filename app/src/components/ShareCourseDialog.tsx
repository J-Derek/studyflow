import React, { useEffect, useId, useState } from 'react';
import { CalendarClock, Clock, Copy, GraduationCap, Layers, Link2, Loader2, NotebookPen, RefreshCw, Share2, X, type LucideIcon } from 'lucide-react';
import type { CourseGrade } from '../types';
import { useDialog } from '../lib/useDialog';
import { confirmAction } from '../lib/confirm';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { fetchSharedCourse, findCourseShare, shareCourse, stopSharingCourse, updateSharedCourse } from '../services/sharedCourses';
import { isPlaceholderName } from '../utils/placeholderProfile';
import { sharePath } from '../utils/shareNote';
import { COURSE_PARTS, DEFAULT_COURSE_PARTS, courseSnapshot, type CoursePart } from '../utils/shareCourse';

const button =
  'inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 text-sm font-medium text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-60 cursor-pointer';
const primary =
  'inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium disabled:opacity-60 cursor-pointer';
const check = 'flex items-center gap-2 min-h-[44px] text-sm text-zinc-800 dark:text-zinc-200 cursor-pointer';

const OFFLINE = 'Could not reach StudyFlow. Check your connection and try again.';

const PART_META: Record<CoursePart, { label: string; icon: LucideIcon }> = {
  notes: { label: 'Notes', icon: NotebookPen },
  deadlines: { label: 'Deadlines', icon: CalendarClock },
  classes: { label: 'Classes', icon: Clock },
  grades: { label: 'Grades', icon: GraduationCap }
};

const usesShareSheet = () =>
  typeof navigator.share === 'function' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

/**
 * Share a course by link: a read-only snapshot of only the parts ticked here (grades off unless ticked). Files never go in. The copy
 * changes only when the student updates it; stopping deletes it.
 */
export const ShareCourseDialog: React.FC<{ course: CourseGrade; onClose: () => void }> = ({ course, onClose }) => {
  const userId = useStudyFlowStore((s) => s.userId);
  const isGuest = useStudyFlowStore((s) => s.isAnonymous);
  const profileName = useStudyFlowStore((s) => s.user.name);
  const { assignments, sessions, notes } = useStudyFlowStore();
  const titleId = useId();
  const dialogRef = useDialog(true, onClose);
  const [busy, setBusy] = useState<null | 'load' | 'create' | 'update' | 'stop'>(userId && !isGuest ? 'load' : null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [shareId, setShareId] = useState<string | null>(null);
  const [parts, setParts] = useState<Set<CoursePart>>(() => new Set(DEFAULT_COURSE_PARTS));
  const name = isPlaceholderName(profileName) ? '' : profileName.trim();
  const [showName, setShowName] = useState(false);
  const url = shareId ? `${window.location.origin}${sharePath(shareId)}` : '';

  // An existing link for this course: show it, with the parts and name it was shared with.
  useEffect(() => {
    if (!userId || isGuest) return;
    let live = true;
    findCourseShare(userId, course.id)
      .then(async (id) => {
        const copy = id ? await fetchSharedCourse(id) : null;
        if (!live || !id || !copy) return;
        setShareId(id);
        setParts(new Set(copy.parts));
        setShowName(!!copy.sharedBy);
      })
      .catch(() => undefined)
      .finally(() => live && setBusy(null));
    return () => {
      live = false;
    };
  }, [userId, isGuest, course.id]);

  const toggle = (p: CoursePart) =>
    setParts((old) => {
      const next = new Set(old);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  const everything = parts.size === COURSE_PARTS.length;
  const snapshot = () => courseSnapshot(course, { assignments, sessions, notes }, parts, showName && name ? name : null);

  const run = async (kind: 'create' | 'update' | 'stop', work: () => Promise<string>) => {
    setError('');
    setStatus('');
    setBusy(kind);
    try {
      setStatus(await work());
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(null);
    }
  };

  const create = () =>
    run('create', async () => {
      if (!userId) throw new Error('no session');
      setShareId(await shareCourse(userId, course.id, snapshot()));
      return 'Link ready. Anyone with it can read what you ticked.';
    });

  const update = () =>
    run('update', async () => {
      if (!shareId) return '';
      await updateSharedCourse(shareId, snapshot());
      return 'Shared copy updated.';
    });

  const stop = async () => {
    if (!shareId || !userId) return;
    const ok = await confirmAction({
      title: `Stop sharing ${course.courseCode}?`,
      body: 'The link stops working for everyone. Your course stays as it is.',
      confirmLabel: 'Stop sharing'
    });
    if (!ok) return;
    await run('stop', async () => {
      await stopSharingCourse(userId, shareId);
      setShareId(null);
      return 'Sharing stopped. The link no longer works.';
    });
  };

  const sendLink = async () => {
    setError('');
    if (usesShareSheet()) {
      try {
        await navigator.share({ title: course.courseCode, url });
      } catch {
        /* closed the share sheet */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Link copied.');
    } catch {
      setError('Could not copy. Select the link above and copy it.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/50">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl bg-surface-light dark:bg-surface-dark border border-zinc-200 dark:border-zinc-800 shadow-xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-base font-semibold text-zinc-900 dark:text-zinc-100 [overflow-wrap:anywhere]">
            Share {course.courseCode}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-2 -mr-2 flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <fieldset className="space-y-0">
          <legend className="text-sm text-zinc-700 dark:text-zinc-300 mb-1">Anyone with the link can read:</legend>
          <label className={check}>
            <input type="checkbox" checked={everything} onChange={() => setParts(new Set(everything ? [] : COURSE_PARTS))} className="h-4 w-4 rounded" />
            <Layers className="h-4 w-4 text-zinc-500" aria-hidden="true" /> Everything
          </label>
          <div className="pl-6 grid grid-cols-2">
            {COURSE_PARTS.map((p) => {
              const { label, icon: Icon } = PART_META[p];
              return (
                <label key={p} className={check}>
                  <input type="checkbox" checked={parts.has(p)} onChange={() => toggle(p)} className="h-4 w-4 rounded" />
                  <Icon className="h-4 w-4 text-zinc-500" aria-hidden="true" /> {label}
                </label>
              );
            })}
          </div>
        </fieldset>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">Files aren't included.</p>

        {name && (
          <label className={check}>
            <input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} className="h-4 w-4 rounded" />
            Show my name ({name})
          </label>
        )}

        {isGuest ? (
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Sign in with Google to share courses by link.</p>
        ) : busy === 'load' ? (
          <p role="status" className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Checking for a link…
          </p>
        ) : !shareId ? (
          <button type="button" onClick={create} disabled={busy !== null || !userId || parts.size === 0} className={primary}>
            {busy === 'create' ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
            {busy === 'create' ? 'Creating link…' : 'Create link'}
          </button>
        ) : (
          <div className="space-y-3">
            <div>
              <label htmlFor={`${titleId}-url`} className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Link
              </label>
              <input
                id={`${titleId}-url`}
                readOnly
                value={url}
                onFocus={(e) => e.target.select()}
                data-testid="share-url"
                className="w-full min-h-[44px] px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={sendLink} className={primary}>
                {usesShareSheet() ? <Share2 className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {usesShareSheet() ? 'Share link' : 'Copy link'}
              </button>
              <button type="button" onClick={update} disabled={busy !== null || parts.size === 0} className={button}>
                {busy === 'update' ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
                Update shared copy
              </button>
              <button type="button" onClick={stop} disabled={busy !== null} className={`${button} text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30`}>
                Stop sharing
              </button>
            </div>
          </div>
        )}

        {!userId && !isGuest && <p className="text-sm text-zinc-700 dark:text-zinc-300">Sharing needs a connection to StudyFlow. Try again in a moment.</p>}
        <p role="status" aria-live="polite" data-testid="share-status" className="text-sm text-zinc-700 dark:text-zinc-300 empty:hidden">
          {status}
        </p>
        {error && (
          <p role="alert" className="text-sm font-medium text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
      </div>
    </div>
  );
};
