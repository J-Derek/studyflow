import { useEffect, useState } from 'react';
import { auth } from './firebase';
import { listFiles, type LocalFileMeta } from './localFiles';

export interface CachedCloudFile {
  id: string;
  name: string;
  size: number;
  type: string;
}

export interface NoteFilesEntry {
  cloud: CachedCloudFile[];
  local: LocalFileMeta[];
  updatedAt: number;
}

const STORAGE_PREFIX = 'studyflow_files_meta_v1:';
const FILES_URL = (import.meta.env.VITE_FILES_API_URL as string | undefined) ?? '';

const memory = new Map<string, Record<string, NoteFilesEntry>>();
const inflight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function currentFilesOwnerKey(): string {
  const u = auth.currentUser;
  if (!u) return 'guest';
  return u.isAnonymous ? `anon:${u.uid}` : `user:${u.uid}`;
}

function readBucket(owner: string): Record<string, NoteFilesEntry> {
  const cached = memory.get(owner);
  if (cached) return cached;
  let parsed: Record<string, NoteFilesEntry> = {};
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_PREFIX + owner) : null;
    if (raw) {
      const obj = JSON.parse(raw) as unknown;
      if (obj && typeof obj === 'object') parsed = obj as Record<string, NoteFilesEntry>;
    }
  } catch {
    parsed = {};
  }
  memory.set(owner, parsed);
  return parsed;
}

function writeBucket(owner: string, bucket: Record<string, NoteFilesEntry>) {
  memory.set(owner, bucket);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_PREFIX + owner, JSON.stringify(bucket));
    }
  } catch {
    /* quota or private mode */
  }
  notify();
}

export function getCachedNoteFiles(noteId: string, owner = currentFilesOwnerKey()): NoteFilesEntry | null {
  if (!noteId) return null;
  return readBucket(owner)[noteId] ?? null;
}

export function setCachedCloudFiles(noteId: string, cloud: CachedCloudFile[], owner = currentFilesOwnerKey()) {
  if (!noteId) return;
  const bucket = { ...readBucket(owner) };
  const prev = bucket[noteId];
  bucket[noteId] = { cloud, local: prev?.local ?? [], updatedAt: Date.now() };
  writeBucket(owner, bucket);
}

export function setCachedLocalFiles(noteId: string, local: LocalFileMeta[], owner = currentFilesOwnerKey()) {
  if (!noteId) return;
  const bucket = { ...readBucket(owner) };
  const prev = bucket[noteId];
  bucket[noteId] = { cloud: prev?.cloud ?? [], local, updatedAt: Date.now() };
  writeBucket(owner, bucket);
}

export function dropCachedNoteFiles(noteId: string, owner = currentFilesOwnerKey()) {
  if (!noteId) return;
  const bucket = { ...readBucket(owner) };
  if (!(noteId in bucket)) return;
  delete bucket[noteId];
  writeBucket(owner, bucket);
}

/** Clears cached file metadata across accounts on sign-out or device reset. */
export function clearAllFilesCache() {
  memory.clear();
  inflight.clear();
  try {
    if (typeof localStorage !== 'undefined') {
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) toRemove.push(k);
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
    }
  } catch {
    /* ignore */
  }
  notify();
}

export function subscribeFilesCache(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Warms local + cloud file lists for the given noteIds in the background (deduped). */
export function warmNoteFiles(noteIds: string[], force = false): void {
  const owner = currentFilesOwnerKey();
  const user = auth.currentUser;
  const signedIn = !!user && !user.isAnonymous && !!FILES_URL;

  for (const noteId of noteIds) {
    if (!noteId) continue;
    const existing = getCachedNoteFiles(noteId, owner);
    if (!force && existing && Date.now() - existing.updatedAt < 45_000) continue;
    const flightKey = `${owner}:${noteId}`;
    if (inflight.has(flightKey)) continue;

    const job = (async () => {
      try {
        const local = await listFiles(noteId).catch(() => [] as LocalFileMeta[]);
        let cloud = getCachedNoteFiles(noteId, owner)?.cloud ?? [];
        if (signedIn && auth.currentUser) {
          const token = await auth.currentUser.getIdToken();
          const res = await fetch(`${FILES_URL}/files?noteId=${encodeURIComponent(noteId)}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) {
            const data = (await res.json()) as { files?: CachedCloudFile[] };
            cloud = data.files ?? [];
          }
        }
        const bucket = { ...readBucket(owner) };
        bucket[noteId] = { cloud, local, updatedAt: Date.now() };
        writeBucket(owner, bucket);
      } catch {
        /* silent background revalidate */
      } finally {
        inflight.delete(flightKey);
      }
    })();

    inflight.set(flightKey, job);
  }
}

export interface FilesSummaryBadge {
  total: number;
  pdfs: number;
  label: string;
}

export function summarizeCachedFiles(noteIds: string[], owner = currentFilesOwnerKey()): FilesSummaryBadge {
  let total = 0;
  let pdfs = 0;
  const bucket = readBucket(owner);
  for (const id of noteIds) {
    const entry = bucket[id];
    if (!entry) continue;
    for (const f of entry.cloud) {
      total += 1;
      if (f.type.toLowerCase().includes('pdf') || f.name.toLowerCase().endsWith('.pdf')) pdfs += 1;
    }
    for (let i = 0; i < entry.local.length; i++) {
      total += 1;
      pdfs += 1;
    }
  }
  if (total === 0) return { total: 0, pdfs: 0, label: '' };
  if (pdfs === total) return { total, pdfs, label: `${pdfs} ${pdfs === 1 ? 'PDF' : 'PDFs'}` };
  if (pdfs > 0) return { total, pdfs, label: `${total} ${total === 1 ? 'file' : 'files'} (${pdfs} ${pdfs === 1 ? 'PDF' : 'PDFs'})` };
  return { total, pdfs: 0, label: `${total} ${total === 1 ? 'file' : 'files'}` };
}

/** React hook: returns 0ms cached file counts for one or more noteIds and silently revalidates in the background. */
export function useFilesSummary(noteIds: string[]): FilesSummaryBadge {
  const key = noteIds.filter(Boolean).join('|');
  const [, setVersion] = useState(0);

  useEffect(() => {
    const ids = key ? key.split('|') : [];
    if (ids.length > 0) warmNoteFiles(ids);
    return subscribeFilesCache(() => setVersion((v) => v + 1));
  }, [key]);

  const ids = key ? key.split('|') : [];
  return summarizeCachedFiles(ids);
}
