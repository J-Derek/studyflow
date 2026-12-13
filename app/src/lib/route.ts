import { useSyncExternalStore } from 'react';

/**
 * The address bar, for the few places that need more than the tab (an assignment's own page, /assignments/<id>).
 * The tab itself stays in the store (getTabFromPath); this only tells listeners that the path changed: on navigate(), on the store's
 * setActiveTab, and on the browser's Back and Forward.
 */
const listeners = new Set<() => void>();

export function notifyPathChange(): void {
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

const currentPath = () => window.location.pathname;

/** The current path, kept up to date. */
export function usePath(): string {
  return useSyncExternalStore(subscribe, currentPath, () => '/');
}

/** Goes to a path inside the app (a new history entry, so Back returns). `replace` swaps the current entry instead. */
export function navigate(path: string, opts: { replace?: boolean; state?: Record<string, unknown> } = {}): void {
  if (window.location.pathname !== path) {
    if (opts.replace) window.history.replaceState(opts.state ?? {}, '', path);
    else window.history.pushState(opts.state ?? {}, '', path);
  }
  window.scrollTo(0, 0);
  notifyPathChange();
}

/** "/assignments/abc" or "/tasks/abc" -> "abc"; anything else -> null. */
export function assignmentIdFromPath(path: string): string | null {
  const m = /^\/(?:assignments|tasks)\/([^/]+)\/?$/i.exec(path);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    // A broken % escape (e.g. /assignments/%E0%A4%A): keep the raw text, which matches no assignment, so the page says it isn't here.
    return m[1];
  }
}

export const assignmentPath = (id: string) => `/assignments/${encodeURIComponent(id)}`;

/** The word in /notes/<word> that means "write a new note". */
export const NEW_NOTE = 'new';

/** "/notes/abc" -> "abc", "/notes/new" -> "new"; anything else -> null. */
export function noteIdFromPath(path: string): string | null {
  const m = /^\/notes\/([^/]+)\/?$/i.exec(path);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return m[1];
  }
}

export const notePath = (id: string | null) => `/notes/${id ? encodeURIComponent(id) : NEW_NOTE}`;
