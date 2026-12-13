import { useEffect, useState } from 'react';
import { currentFilesOwnerKey } from '../lib/filesCache';

const STORAGE_PREFIX = 'studyflow_task_notes_v1:';
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

function readMap(owner = currentFilesOwnerKey()): Record<string, string[]> {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_PREFIX + owner) : null;
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function writeMap(map: Record<string, string[]>, owner = currentFilesOwnerKey()) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_PREFIX + owner, JSON.stringify(map));
    }
  } catch {
    /* ignore */
  }
  notify();
}

export function getTaskNoteIds(assignmentId: string, owner = currentFilesOwnerKey()): string[] {
  if (!assignmentId) return [];
  return readMap(owner)[assignmentId] ?? [];
}

export function linkNoteToTask(assignmentId: string, noteId: string, owner = currentFilesOwnerKey()) {
  if (!assignmentId || !noteId) return;
  const map = { ...readMap(owner) };
  const prev = map[assignmentId] ?? [];
  if (!prev.includes(noteId)) {
    map[assignmentId] = [noteId, ...prev];
    writeMap(map, owner);
  }
}

export function unlinkTaskNotes(assignmentId: string, owner = currentFilesOwnerKey()) {
  if (!assignmentId) return;
  const map = { ...readMap(owner) };
  if (!(assignmentId in map)) return;
  delete map[assignmentId];
  writeMap(map, owner);
}

export function clearAllTaskNotes() {
  try {
    if (typeof localStorage !== 'undefined') {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) keys.push(k);
      }
      keys.forEach((k) => localStorage.removeItem(k));
    }
  } catch {
    /* ignore */
  }
  notify();
}

export function useTaskNoteIds(assignmentId: string): string[] {
  const [, setTick] = useState(0);
  useEffect(() => {
    const fn = () => setTick((n) => n + 1);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return getTaskNoteIds(assignmentId);
}
