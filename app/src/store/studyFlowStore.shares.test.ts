import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Note } from '../types';

/** Audit: "Delete everything" and restoring a backup must stop shared links and remove semester records. Firestore is faked. */
const deleted: string[] = [];

vi.mock('../lib/firebase', () => ({ db: {}, auth: {}, googleProvider: {} }));
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...segs: string[]) => ({ path: segs.join('/') }),
  doc: (_db: unknown, ...segs: string[]) => ({ path: segs.join('/') }),
  query: (ref: { path: string }) => ref,
  limit: () => ({}),
  where: () => ({}),
  startAfter: () => ({}),
  serverTimestamp: () => 'SERVER_TS',
  setDoc: vi.fn(async () => undefined),
  deleteDoc: vi.fn(async (ref: { path: string }) => {
    deleted.push(ref.path);
  }),
  getDocs: vi.fn(async () => ({ docs: [], empty: true })),
  writeBatch: () => ({ set: vi.fn(), update: vi.fn(), delete: vi.fn(), commit: vi.fn(async () => undefined) }),
  onSnapshot: () => () => undefined
}));
const shares = vi.hoisted(() => ({ stopSharing: vi.fn(async (_uid: string, _id: string) => undefined), stopAllSharing: vi.fn(async (_uid: string) => 0) }));
vi.mock('../services/sharedNotes', () => shares);

import { useStudyFlowStore } from './studyFlowStore';
import { canRetry, clearSyncErrors, getSyncErrors } from '../lib/syncErrors';

// Cloud saves go through a lazy import (services/cloud.ts), so give them a moment.
const flush = () => new Promise((r) => setTimeout(r, 60));
const s = () => useStudyFlowStore.getState();
const note = (id: string, over: Partial<Note> = {}): Note => ({
  id, title: id, body: '', course: '', pinned: false, createdAt: '2026-11-01T00:00:00.000Z', editedAt: '2026-11-01T00:00:00.000Z', ...over
});
const LINK = (n: number) => `link${n}`.padEnd(24, 'x');

beforeEach(() => {
  deleted.length = 0;
  shares.stopSharing.mockClear();
  shares.stopAllSharing.mockReset().mockResolvedValue(0);
  clearSyncErrors();
  s().resetStore();
  s().setAuthUser('A', false, 'a@x.com', 'A');
});

describe('Delete everything', () => {
  it('stops every shared link and deletes the semester records', async () => {
    useStudyFlowStore.setState({
      notes: [note('n1', { shareId: LINK(1) })],
      periods: [{ id: 'p1', name: 'Sem 1', label: 'semester', archivedAt: '2026-01-01T00:00:00.000Z', counts: { assignments: 0, sessions: 0, grades: 0, notes: 0 } }]
    });
    s().clearAllData();
    await flush();
    expect(shares.stopAllSharing).toHaveBeenCalledWith('A');
    expect(deleted).toContain('users/A/semesters/p1');
  });

  it('reports a failed stop, with Retry', async () => {
    shares.stopAllSharing.mockRejectedValueOnce(Object.assign(new Error('offline'), { code: 'unavailable' }));
    s().clearAllData();
    await flush();
    const errors = getSyncErrors();
    expect(errors).toHaveLength(1);
    expect(canRetry(errors[0]!.id)).toBe(true);
  });
});

describe('Restoring a backup', () => {
  it('stops the links of notes it removes (current and archived) and keeps the link of a note it keeps', async () => {
    useStudyFlowStore.setState({
      notes: [note('gone', { shareId: LINK(1) }), note('kept', { shareId: LINK(2) })],
      archived: { assignments: [], sessions: [], grades: [], notes: [note('old', { shareId: LINK(3), archivedPeriod: 'p1' })] }
    });
    // a backup never carries shareId (utils/backupValidator drops it)
    s().importLedger({ assignments: [], sessions: [], grades: [], notes: [note('kept', { title: 'from the file' })] });
    await flush();
    expect(shares.stopSharing.mock.calls.map((c) => c[1]).sort()).toEqual([LINK(1), LINK(3)]);
    expect(s().notes).toEqual([expect.objectContaining({ id: 'kept', title: 'from the file', shareId: LINK(2) })]);
  });
});
