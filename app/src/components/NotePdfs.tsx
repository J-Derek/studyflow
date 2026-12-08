import React, { useCallback, useEffect, useRef, useState } from 'react';
import { confirmAction } from '../lib/confirm';
import { Paperclip, FileText, Trash2 } from 'lucide-react';
import { addFile, deleteFile, formatBytes, getFileBlob, listFiles, MAX_FILE_BYTES, type LocalFileMeta } from '../lib/localFiles';

/**
 * PDFs the student keeps on this device for a note. They are never uploaded, so they do not appear on other devices.
 * Opened in a new tab.
 */
export const NotePdfs: React.FC<{ noteId: string }> = ({ noteId }) => {
  const [files, setFiles] = useState<LocalFileMeta[]>([]);
  const [filesReady, setFilesReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      setFiles(await listFiles(noteId));
    } catch {
      setFiles([]);
    } finally {
      setFilesReady(true);
    }
  }, [noteId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const attach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (picked.length === 0) return;
    setError('');
    setBusy(true);
    try {
      for (const file of picked) await addFile(noteId, file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that file.');
    } finally {
      setBusy(false);
      await refresh();
    }
  };

  // Read the file first (a local read, well within the browser's click allowance), then open the tab straight on it.
  // An empty tab opened before the read could be left blank if the read failed.
  const open = async (meta: LocalFileMeta) => {
    setError('');
    try {
      const blob = await getFileBlob(meta.id);
      if (!blob) {
        setError('That file is no longer on this device.');
        await refresh();
        return;
      }
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setError('Could not open that file.');
    }
  };

  const remove = async (meta: LocalFileMeta) => {
    if (!(await confirmAction({ title: `Remove ${meta.name}?`, body: 'The PDF is removed from this device. The note itself is not changed.', confirmLabel: 'Remove PDF' }))) return;
    try {
      await deleteFile(meta.id);
    } catch {
      setError('Could not remove that file.');
    }
    await refresh();
  };

  return (
    <section aria-labelledby="note-files-heading" className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h2 id="note-files-heading" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
          <Paperclip className="h-4 w-4" aria-hidden="true" />
          PDFs on this device
        </h2>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          aria-label={`Add a PDF. Kept only on this device, up to ${formatBytes(MAX_FILE_BYTES)} each.`}
          className="min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 dark:border-zinc-600 text-sm font-medium text-zinc-800 dark:text-zinc-100 cursor-pointer disabled:opacity-60"
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          {busy ? 'Adding…' : 'Add a PDF'}
        </button>
        <input ref={inputRef} type="file" accept="application/pdf,.pdf" multiple onChange={attach} className="sr-only" aria-label="Choose PDF files" tabIndex={-1} />
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      {filesReady && files.length > 0 && (
        <ul className="space-y-2">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 pl-3">
              <button type="button" onClick={() => open(f)} className="flex-1 min-w-0 min-h-[44px] text-left text-sm text-zinc-900 dark:text-zinc-100 cursor-pointer" title={`Open ${f.name}`}>
                <span className="block truncate font-medium">{f.name}</span>
                <span className="block text-xs text-zinc-600 dark:text-zinc-400">{formatBytes(f.size)}</span>
              </button>
              <button
                type="button"
                onClick={() => remove(f)}
                aria-label={`Remove ${f.name} from this device`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
