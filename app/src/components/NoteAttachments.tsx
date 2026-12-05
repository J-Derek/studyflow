import { useCallback, useEffect, useState } from 'react';
import { Paperclip } from 'lucide-react';
import { auth } from '../lib/firebase';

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

/** Attachments for one saved note: attach, download and remove. Stored with the file, never on the note itself. */
export const NoteAttachments: React.FC<{ noteId: string }> = ({ noteId }) => {
  const [files, setFiles] = useState<Attachment[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const user = auth.currentUser;
  const signedIn = !!user && !user.isAnonymous;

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
    if (!signedIn || !FILES_URL) return;
    request(`/files?noteId=${encodeURIComponent(noteId)}`)
      .then((res) => res.json() as Promise<{ files: Attachment[] }>)
      .then((data) => setFiles(data.files))
      .catch((err: Error) => setError(err.message));
  }, [noteId, signedIn, request]);

  if (!FILES_URL) return null;

  if (!signedIn) {
    return <p className="text-xs text-zinc-600 dark:text-zinc-400">Sign in with Google to attach files to notes. Guest accounts cannot.</p>;
  }

  const attach = async (file: File) => {
    setBusy(true);
    setError('');
    try {
      const res = await request(`/files?noteId=${encodeURIComponent(noteId)}`, {
        method: 'POST',
        headers: { 'X-File-Name': encodeURIComponent(file.name) },
        body: file
      });
      const added = (await res.json()) as Attachment;
      setFiles((prev) => [...prev, added]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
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
      setFiles((prev) => prev.filter((x) => x.id !== f.id));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <section aria-label="Attachments" className="space-y-2">
      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-2 text-sm">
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
              <button type="button" onClick={() => void download(f)} className="min-h-[44px] px-2 text-blue-700 dark:text-blue-300 underline cursor-pointer">
                Download
              </button>
              <button type="button" onClick={() => void remove(f)} className="min-h-[44px] px-2 text-red-700 dark:text-red-300 underline cursor-pointer">
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-zinc-600 dark:text-zinc-400">PDF, Word, PowerPoint, Excel, images. Max {MAX_MB} MB each.</p>
      <label
        title={ATTACH_NOTE}
        className="inline-flex min-h-[44px] items-center gap-2 px-3 rounded-lg border border-zinc-300 dark:border-zinc-600 text-sm font-medium cursor-pointer"
      >
        <Paperclip className="h-4 w-4" aria-hidden="true" />
        {busy ? 'Uploading…' : 'Attach file'}
        <input
          type="file"
          aria-label={`Attach file. ${ATTACH_NOTE}`}
          accept=".pdf,.docx,.doc,.pptx,.ppt,.xlsx,.xls,.odt,.odp,.ods,.txt,.md,.csv,.rtf,.png,.jpg,.jpeg,.webp,.gif"
          className="sr-only"
          disabled={busy || files.length >= MAX_FILES}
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
