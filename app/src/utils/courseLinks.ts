import { useEffect, useState } from 'react';
import { currentFilesOwnerKey } from '../lib/filesCache';
import { courseKey } from './courses';
import { safeHref } from './miniMarkdown';

export interface ResourceLink {
  id: string;
  title: string;
  url: string;
  youtubeId?: string;
  courseCode?: string;
  noteId?: string;
  assignmentId?: string;
  addedAt: string;
}

export interface ResourceLinkScope {
  courseCode?: string;
  noteId?: string;
  assignmentId?: string;
}

const STORAGE_PREFIX = 'studyflow_links_v1:';
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

/** Extracts an 11-character YouTube video ID from watch, short, embed, shorts, or live URLs. */
export function extractYouTubeId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.replace(/^www\./i, '').toLowerCase();
    let candidate = '';
    if (host === 'youtu.be') {
      candidate = u.pathname.split('/').filter(Boolean)[0] ?? '';
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') {
        candidate = u.searchParams.get('v') ?? '';
      } else {
        const parts = u.pathname.split('/').filter(Boolean);
        if (parts[0] && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
          candidate = parts[1] ?? '';
        }
      }
    }
    return YT_ID.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

export function normalizeResourceUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const safe = safeHref(withProto);
  if (!safe || !/^https?:\/\//i.test(safe)) return null;
  return safe;
}

function readAll(owner = currentFilesOwnerKey()): ResourceLink[] {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_PREFIX + owner) : null;
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ResourceLink[]) : [];
  } catch {
    return [];
  }
}

function writeAll(list: ResourceLink[], owner = currentFilesOwnerKey()) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_PREFIX + owner, JSON.stringify(list));
    }
  } catch {
    /* ignore */
  }
  notify();
}

export function listResourceLinks(scope: ResourceLinkScope, owner = currentFilesOwnerKey()): ResourceLink[] {
  const all = readAll(owner);
  const cKey = scope.courseCode ? courseKey(scope.courseCode) : '';
  return all.filter((item) => {
    if (scope.noteId && item.noteId === scope.noteId) return true;
    if (scope.assignmentId && item.assignmentId === scope.assignmentId) return true;
    if (!scope.noteId && !scope.assignmentId && cKey && item.courseCode && courseKey(item.courseCode) === cKey) return true;
    return false;
  });
}

export function addResourceLink(
  input: { title?: string; url: string } & ResourceLinkScope,
  owner = currentFilesOwnerKey()
): ResourceLink {
  const cleanUrl = normalizeResourceUrl(input.url);
  if (!cleanUrl) throw new Error('Enter a valid web address (https://…).');
  const youtubeId = extractYouTubeId(cleanUrl) ?? undefined;
  let fallbackTitle = cleanUrl;
  try {
    const parsed = new URL(cleanUrl);
    fallbackTitle = youtubeId ? `YouTube lecture (${youtubeId})` : parsed.hostname.replace(/^www\./, '') + (parsed.pathname !== '/' ? parsed.pathname : '');
  } catch {
    /* keep cleanUrl */
  }
  const link: ResourceLink = {
    id: `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: (input.title?.trim() || fallbackTitle).slice(0, 120),
    url: cleanUrl,
    youtubeId,
    courseCode: input.courseCode?.trim() || undefined,
    noteId: input.noteId || undefined,
    assignmentId: input.assignmentId || undefined,
    addedAt: new Date().toISOString()
  };
  const prev = readAll(owner);
  writeAll([...prev, link], owner);
  return link;
}

export function removeResourceLink(id: string, owner = currentFilesOwnerKey()) {
  const next = readAll(owner).filter((x) => x.id !== id);
  writeAll(next, owner);
}

export function renameCourseResourceLinks(oldCode: string, newCode: string, owner = currentFilesOwnerKey()) {
  const oldKey = courseKey(oldCode);
  if (!oldKey) return;
  const all = readAll(owner);
  let changed = false;
  const next = all.map((item) => {
    if (item.courseCode && courseKey(item.courseCode) === oldKey) {
      changed = true;
      return { ...item, courseCode: newCode };
    }
    return item;
  });
  if (changed) writeAll(next, owner);
}

export function clearAllResourceLinks() {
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

export function useResourceLinks(scope: ResourceLinkScope): ResourceLink[] {
  const [, setTick] = useState(0);
  useEffect(() => {
    const fn = () => setTick((n) => n + 1);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return listResourceLinks(scope);
}
