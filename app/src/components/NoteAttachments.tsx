import { useCallback, useEffect, useState } from 'react';
import { Columns2, FileImage, FileSpreadsheet, FileText, Paperclip, Presentation, Trash2, type LucideIcon } from 'lucide-react';
import { auth } from '../lib/firebase';
import { confirmAction } from '../lib/confirm';
import { addFile, deleteFile, formatBytes, getFileBlob, listFiles, MAX_FILE_BYTES, type LocalFileMeta } from '../lib/localFiles';
import { getCachedNoteFiles, setCachedCloudFiles, setCachedLocalFiles } from '../lib/filesCache';

// Files are stored by the Worker (see docs/R2-UPLOADS.md). Only signed-in students can use them.
const FILES_URL = (import.meta.env.VITE_FILES_API_URL as string | undefined) ?? '';
const MAX_MB = 10;
const MAX_FILES = 40;
// The full list lives in the attach button's title and aria-label, so the screen stays short.
const ACCEPTED_LIST =
  'PDF, Word (.docx, .doc), PowerPoint (.pptx, .ppt), Excel (.xlsx, .xls), OpenDocument (.odt, .odp, .ods), text (.txt, .md, .csv), RTF, and PNG, JPG, WebP or GIF images';
const ATTACH_NOTE = `${ACCEPTED_LIST}. Each file can be up to ${MAX_MB} MB, and you can keep up to ${MAX_FILES} files. Files with macros, programs, scripts, HTML, ZIP archives and password-protected files are refused. Attachments are private to you and are not included in shared links.`;
// Types the browser can show in a new tab. Other types (Word, PowerPoint, Excel, OpenDocument, RTF) are downloaded instead.
const OPENS_IN_TAB = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'text/plain']);
const canOpenInTab = (type: string) => OPENS_IN_TAB.has(type.split(';')[0]!.trim());

interface Attachment {
  id: string;
  name: string;
  size: number;
  type: string;
}

const kb = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

// One icon and colour per kind of file. The label is for screen readers and the tooltip.
const kindOf = (type: string): { label: string; Icon: LucideIcon; tone: string } => {
  const t = type.toLowerCase();
  if (t.startsWith('image/')) return { label: 'Image', Icon: FileImage, tone: 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300' };
  if (t.includes('pdf')) return { label: 'PDF', Icon: FileText, tone: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' };
  if (/presentation|powerpoint/.test(t)) return { label: 'PowerPoint', Icon: Presentation, tone: 'bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300' };
  if (/spreadsheet|excel/.test(t)) return { label: 'Excel', Icon: FileSpreadsheet, tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' };
  if (/wordprocessing|msword|opendocument\.text|rtf/.test(t)) return { label: 'Word', Icon: FileText, tone: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' };
  return { label: 'Text', Icon: FileText, tone: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300' };
};

export interface SplitPdfTarget {
  name: string;
  blob: Blob;
}

/** Unified Files section: cloud R2 attachments when signed in, or device-only PDFs for guests (plus any legacy device PDFs). */
export const NoteAttachments: React.FC<{ noteId: string; onOpenBeside?: (pdf: SplitPdfTarget) => void }> = ({ noteId, onOpenBeside }) => {
  const [files, setFiles] = useState<Attachment[]>(() => getCachedNoteFiles(noteId)?.cloud ?? []);
  const [localFiles, setLocalFiles] = useState<LocalFileMeta[]>(() => getCachedNoteFiles(noteId)?.local ?? []);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const user = auth.currentUser;
  const signedIn = !!user && !user.isAnonymous && !!FILES_URL;

  const refreshLocal = useCallback(async () => {
    try {
      const next = await listFiles(noteId);
      setLocalFiles(next);
      setCachedLocalFiles(noteId, next);
    } catch {
      setLocalFiles([]);
    }
  }, [noteId]);

  const request = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch(`${FILES_URL}${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token ?? ''}` } });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({ error: '' }))) as { error?: string };
        throw new Error(body.error || 'Something went wrong with that file. Try again.');
      }
      return res;
    },
    []
  );

  useEffect(() => {
    const cached = getCachedNoteFiles(noteId);
    if (cached) {
      setFiles(cached.cloud);
      setLocalFiles(cached.local);
    }
    void refreshLocal();
    if (!signedIn) return;
    request(`/files?noteId=${encodeURIComponent(noteId)}`)
      .then((res) => res.json() as Promise<{ files: Attachment[] }>)
      .then((data) => {
        setFiles(data.files);
        setCachedCloudFiles(noteId, data.files);
      })
      .catch((err: Error) => setError(err.message));
  }, [noteId, signedIn, request, refreshLocal]);

  // Image thumbnails only: each image is fetched with the sign-in token and shown from a blob address, released when the list changes.
  useEffect(() => {
    let live = true;
    const made: string[] = [];
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue;
      request(`/files/${f.id}`)
        .then((res) => res.blob())
        .then((blob) => {
          if (!live) return;
          const url = URL.createObjectURL(blob);
          made.push(url);
          setThumbs((prev) => ({ ...prev, [f.id]: url }));
        })
        .catch(() => undefined);
    }
    return () => {
      live = false;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [files, request]);

  const attach = async (file: File) => {
    setBusy(true);
    setError('');
    try {
      if (signedIn) {
        const res = await request(`/files?noteId=${encodeURIComponent(noteId)}`, {
          method: 'POST',
          headers: { 'X-File-Name': encodeURIComponent(file.name) },
          body: file
        });
        const added = (await res.json()) as Attachment;
        setFiles((prev) => {
          const next = [...prev, added];
          setCachedCloudFiles(noteId, next);
          return next;
        });
      } else {
        await addFile(noteId, file);
        await refreshLocal();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const openLocal = async (meta: LocalFileMeta) => {
    setError('');
    try {
      const blob = await getFileBlob(meta.id);
      if (!blob) {
        setError('That file is no longer on this device.');
        await refreshLocal();
        return;
      }
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setError('Could not open that file.');
    }
  };

  const removeLocal = async (meta: LocalFileMeta) => {
    if (!(await confirmAction({ title: `Remove ${meta.name}?`, body: 'The PDF is removed from this device. The note itself is not changed.', confirmLabel: 'Remove PDF' }))) return;
    try {
      await deleteFile(meta.id);
    } catch {
      setError('Could not remove that file.');
    }
    await refreshLocal();
  };

  const fetchFile = async (f: Attachment) => (await request(`/files/${f.id}`)).blob();

  const download = async (f: Attachment) => {
    try {
      const url = URL.createObjectURL(await fetchFile(f));
      const a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  // The tab is opened on the click itself (a tab opened later is blocked), then pointed at the file once it has loaded.
  // Word, PowerPoint, Excel and other types cannot be shown by the browser, so they download as before.
  const open = (f: Attachment) => {
    if (!canOpenInTab(f.type)) {
      void download(f);
      return;
    }
    setError('');
    const tab = window.open('', '_blank');
    fetchFile(f)
      .then((blob) => {
        const url = URL.createObjectURL(new Blob([blob], { type: f.type.split(';')[0] }));
        if (!tab) {
          URL.revokeObjectURL(url);
          setError('Your browser blocked the new tab. Allow pop-ups for this site, or use Download.');
          return;
        }
        tab.location.href = url;
        // Let the new tab load the file before the address is released.
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      })
      .catch((err: Error) => {
        tab?.close();
        setError(err.message);
      });
  };

  const remove = async (f: Attachment) => {
    try {
      await request(`/files/${f.id}`, { method: 'DELETE' });
      setFiles((prev) => {
        const next = prev.filter((x) => x.id !== f.id);
        setCachedCloudFiles(noteId, next);
        return next;
      });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const openCloudBeside = async (f: Attachment) => {
    if (!onOpenBeside) return;
    setError('');
    try {
      const raw = await fetchFile(f);
      onOpenBeside({ name: f.name, blob: new Blob([raw], { type: 'application/pdf' }) });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const openLocalBeside = async (meta: LocalFileMeta) => {
    if (!onOpenBeside) return;
    setError('');
    try {
      const blob = await getFileBlob(meta.id);
      if (!blob) {
        setError('That file is no longer on this device.');
        await refreshLocal();
        return;
      }
      onOpenBeside({ name: meta.name, blob });
    } catch {
      setError('Could not open that file.');
    }
  };

  return (
    <section aria-label="Files" className="space-y-2 pt-2 border-t border-zinc-200/70 dark:border-zinc-800/70">
      {(files.length > 0 || localFiles.length > 0) && (
        <ul className="space-y-1.5">
          {files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-2 text-sm">
              {(() => {
                const { label, Icon, tone } = kindOf(f.type);
                return thumbs[f.id] ? (
                  <img src={thumbs[f.id]} alt="" title={label} className="h-9 w-9 shrink-0 rounded-lg object-cover motion-safe:transition-opacity" />
                ) : (
                  <span title={label} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">{label}</span>
                  </span>
                );
              })()}
              <span className="min-w-0 break-all">{f.name}</span>
              <span className="text-xs text-zinc-600 dark:text-zinc-400">{kb(f.size)}</span>
              <button
                type="button"
                onClick={() => open(f)}
                title={canOpenInTab(f.type) ? `Open ${f.name} in a new tab` : `Word, PowerPoint, Excel and similar files download instead of opening`}
                className="min-h-[44px] px-2 text-blue-700 dark:text-blue-300 underline cursor-pointer"
              >
                Open
              </button>
              {onOpenBeside && f.type.toLowerCase().includes('pdf') && (
                <button
                  type="button"
                  onClick={() => void openCloudBeside(f)}
                  className="hidden lg:inline-flex items-center gap-1 min-h-[44px] px-2 text-blue-700 dark:text-blue-300 underline cursor-pointer"
                >
                  <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Beside note</span>
                </button>
              )}
              <button type="button" onClick={() => void download(f)} className="min-h-[44px] px-2 text-blue-700 dark:text-blue-300 underline cursor-pointer">
                Download
              </button>
              <button type="button" onClick={() => void remove(f)} className="min-h-[44px] px-2 text-red-700 dark:text-red-300 underline cursor-pointer">
                Remove
              </button>
            </li>
          ))}
          {localFiles.map((f) => (
            <li key={f.id} className="flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 pl-3">
              <button type="button" onClick={() => void openLocal(f)} className="flex-1 min-w-0 min-h-[44px] text-left text-sm text-zinc-900 dark:text-zinc-100 cursor-pointer" title={`Open ${f.name}`}>
                <span className="block truncate font-medium">{f.name}</span>
                <span className="block text-xs text-zinc-600 dark:text-zinc-400">{formatBytes(f.size)} · on this device</span>
              </button>
              {onOpenBeside && (
                <button
                  type="button"
                  onClick={() => void openLocalBeside(f)}
                  className="hidden lg:inline-flex items-center gap-1 min-h-[44px] px-2.5 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg cursor-pointer"
                >
                  <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Beside note</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void removeLocal(f)}
                aria-label={`Remove ${f.name} from this device`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-zinc-600 dark:text-zinc-400">
        {signedIn
          ? `PDF, Word, PowerPoint, Excel, images. Max ${MAX_MB} MB each.`
          : `PDFs only (max ${formatBytes(MAX_FILE_BYTES)}), saved on this device. Sign in with Google to attach any file and sync across devices.`}
      </p>
      <label
        title={signedIn ? ATTACH_NOTE : `Attach PDF. Kept on this device, up to ${formatBytes(MAX_FILE_BYTES)} each.`}
        className="inline-flex min-h-[44px] items-center gap-2 px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 text-sm font-medium cursor-pointer"
      >
        <Paperclip className="h-4 w-4" aria-hidden="true" />
        {busy ? (signedIn ? 'Uploading…' : 'Adding…') : 'Attach file'}
        <input
          type="file"
          aria-label={signedIn ? `Attach file. ${ATTACH_NOTE}` : `Attach file. PDFs only, kept on this device up to ${formatBytes(MAX_FILE_BYTES)}.`}
          accept={signedIn ? '.pdf,.docx,.doc,.pptx,.ppt,.xlsx,.xls,.odt,.odp,.ods,.txt,.md,.csv,.rtf,.png,.jpg,.jpeg,.webp,.gif' : 'application/pdf,.pdf'}
          className="sr-only"
          disabled={busy || (signedIn && files.length >= MAX_FILES)}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void attach(file);
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </section>
  );
};
