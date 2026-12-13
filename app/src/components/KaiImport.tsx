import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { auth } from '../lib/firebase';
import { useDialog } from '../lib/useDialog';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { LIMITS } from '../utils/limits';
import { findClashes } from '../utils/timetable';
import type { Term } from '../utils/calendarMonth';
import { isComplete, toSession, type KaiClass } from '../utils/kaiDraft';

const API = (import.meta.env.VITE_FILES_API_URL as string | undefined) ?? '';
/** Off until the Worker is deployed with a model key: set VITE_KAI_ENABLED=1 to show the button. */
export const KAI_ON = import.meta.env.VITE_KAI_ENABLED === '1' && !!API;

const NOTICE_KEY = 'studyflow_kai_ok_v1';
const MAX_BASE64 = 5_600_000; // same limit as the Worker
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const field = 'w-full min-h-[44px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 text-sm text-zinc-900 dark:text-zinc-100';
const primary = 'w-full min-h-[44px] rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-sm font-medium cursor-pointer disabled:opacity-50 disabled:cursor-default';

type Row = KaiClass & { key: number; include: boolean };

const dataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Photos are shrunk before sending (less data, lower cost); PDFs go as they are. */
async function toBase64(file: File): Promise<string> {
  let url = '';
  if (file.type.startsWith('image/')) {
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    url = canvas.toDataURL('image/jpeg', 0.85);
  } else url = await dataUrl(file);
  return url.slice(url.indexOf(',') + 1);
}

export const KaiImport: React.FC<{ term: Term; onClose: () => void }> = ({ term, onClose }) => {
  const dialogRef = useDialog(true, onClose);
  const sessions = useStudyFlowStore((s) => s.sessions);
  const addSession = useStudyFlowStore((s) => s.addSession);
  const [agreed, setAgreed] = useState(() => localStorage.getItem(NOTICE_KEY) === '1');
  const [units, setUnits] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const user = auth.currentUser;
  const signedIn = !!user && !user.isAnonymous;

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Only ever runs from the button, and never retries on its own: each scan costs money.
  const scan = async () => {
    if (!file || !user) return;
    setBusy(true);
    setError('');
    try {
      const body = await toBase64(file);
      if (body.length > MAX_BASE64) throw new Error('That file is too big. Use a photo or a PDF under 4 MB.');
      const res = await fetch(`${API}/kai/timetable?units=${encodeURIComponent(units)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'Content-Type': 'text/plain' },
        body
      });
      const out = (await res.json().catch(() => ({}))) as { classes?: KaiClass[]; error?: string };
      if (!res.ok || !out.classes) throw new Error(out.error || 'Kai could not read that file. Try again.');
      if (out.classes.length === 0) throw new Error('No classes found. Try a clearer photo, or check the unit codes.');
      setRows(out.classes.map((c, key) => ({ ...c, key, include: true })));
    } catch (err) {
      setError(err instanceof TypeError ? 'No connection. Check your network and try again.' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const change = (key: number, updates: Partial<Row>) => setRows((all) => all!.map((r) => (r.key === key ? { ...r, ...updates } : r)));
  const ready = rows?.filter((r) => r.include && isComplete(r)) ?? [];
  const blocked = rows?.filter((r) => r.include && !isComplete(r)).length ?? 0;
  const current = sessions.filter((s) => !s.archivedPeriod);

  const clashesWith = (row: Row) => {
    if (!isComplete(row)) return [];
    const others = ready.filter((r) => r.key !== row.key).map((r) => ({ ...toSession(r), id: `kai-${r.key}` }));
    return findClashes([...current, ...others], toSession(row), term).map((s) => s.title);
  };

  const add = () => {
    ready.forEach((r) => addSession(toSession(r)));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="kai-title"
        className="bg-surface-light dark:bg-surface-dark rounded-xl w-full max-w-3xl max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-2xl border border-zinc-200 dark:border-zinc-800"
      >
        <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-200 dark:border-zinc-800">
          <h2 id="kai-title" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Import timetable with Kai</h2>
          <button type="button" onClick={onClose} aria-label="Close" title="Close" className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded text-zinc-600 dark:text-zinc-400 cursor-pointer">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-sm text-zinc-700 dark:text-zinc-300">
          {!signedIn ? (
            <p>Sign in with Google to use Kai. You can still add classes by hand with Add block.</p>
          ) : !agreed ? (
            <>
              <p>Kai sends the photo or PDF you choose to Google (Gemini) to read it. StudyFlow does not keep the file. Choose a file that shows only your timetable, without your name or student number where you can.</p>
              <p>Kai can misread. Nothing is saved until you check each class and tap Add.</p>
              <button type="button" className={primary} onClick={() => { localStorage.setItem(NOTICE_KEY, '1'); setAgreed(true); }}>I understand</button>
            </>
          ) : !rows ? (
            <>
              <label className="block">
                Your unit codes (helps with a big faculty timetable)
                <input type="text" value={units} onChange={(e) => setUnits(e.target.value)} maxLength={200} placeholder="ACS 441, ACS 442" className={field} />
              </label>
              <label className="block">
                Timetable photo or PDF
                <input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setError(''); }} className={`${field} py-2`} />
              </label>
              <button type="button" className={primary} disabled={!file || busy} onClick={scan}>{busy ? 'Reading your timetable' : 'Read timetable'}</button>
            </>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <a href={preview} target="_blank" rel="noopener noreferrer" className="inline-flex items-center min-h-[44px] underline">Open the original to compare</a>
                {file?.type.startsWith('image/') && <img src={preview} alt="The timetable you uploaded" className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 max-h-48 md:max-h-none object-contain" />}
              </div>
              <ul className="space-y-2">
                {rows.map((r, i) => {
                  const clashes = r.include ? clashesWith(r) : [];
                  return (
                    <li key={r.key} aria-label={`Class ${i + 1}`} className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-2 space-y-2">
                      <label className="flex items-center gap-2 min-h-[44px]">
                        <input type="checkbox" checked={r.include} onChange={(e) => change(r.key, { include: e.target.checked })} />
                        Add this class
                      </label>
                      <input aria-label="Title" value={r.title} maxLength={LIMITS.blockTitle} onChange={(e) => change(r.key, { title: e.target.value })} placeholder="Title" className={field} />
                      <input aria-label="Course" value={r.course} maxLength={LIMITS.courseCode} onChange={(e) => change(r.key, { course: e.target.value })} placeholder="Course code" className={field} />
                      <select aria-label="Day" value={r.day ?? ''} onChange={(e) => change(r.key, { day: e.target.value === '' ? null : Number(e.target.value) })} className={field}>
                        <option value="">Pick a day</option>
                        {DAYS.map((d, n) => <option key={d} value={n}>{d}</option>)}
                      </select>
                      <div className="flex gap-2">
                        <input aria-label="Starts" type="time" value={r.start} onChange={(e) => change(r.key, { start: e.target.value })} className={field} />
                        <input aria-label="Ends" type="time" value={r.end} onChange={(e) => change(r.key, { end: e.target.value })} className={field} />
                      </div>
                      <input aria-label="Room" value={r.location} maxLength={LIMITS.blockLocation} onChange={(e) => change(r.key, { location: e.target.value })} placeholder="Room" className={field} />
                      {r.include && !isComplete(r) && <p className="text-xs text-rose-700 dark:text-rose-300">Fill in the title, day and times.</p>}
                      {clashes.length > 0 && <p className="text-xs text-amber-900 dark:text-amber-200">Clashes with {clashes.join(', ')}.</p>}
                    </li>
                  );
                })}
              </ul>
              <button type="button" className={`${primary} md:col-span-2`} disabled={ready.length === 0 || blocked > 0} onClick={add}>
                {blocked > 0 ? `Finish ${blocked} unfinished ${blocked === 1 ? 'class' : 'classes'}` : `Add ${ready.length} ${ready.length === 1 ? 'class' : 'classes'}`}
              </button>
            </div>
          )}
          {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
        </div>
      </div>
    </div>
  );
};
