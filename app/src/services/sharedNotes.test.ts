import { describe, expect, it, vi } from 'vitest';

/** stopAllSharing must ask the server: offline, a cache read finds no share markers and every link would quietly stay public. */
vi.mock('../lib/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => {
  const offline = async () => {
    throw Object.assign(new Error('offline'), { code: 'unavailable' });
  };
  return {
    collection: () => ({}),
    doc: () => ({}),
    query: () => ({}),
    limit: () => ({}),
    deleteField: () => ({}),
    serverTimestamp: () => ({}),
    Timestamp: class {},
    getDoc: offline,
    getDocsFromServer: offline,
    getDocs: async () => ({ docs: [], empty: true, size: 0 }), // what the cache answers offline
    writeBatch: () => ({ set: vi.fn(), delete: vi.fn(), commit: vi.fn(async () => undefined) })
  };
});

import { stopAllSharing } from './sharedNotes';

describe('stopAllSharing', () => {
  it('fails while offline instead of finding nothing to stop', async () => {
    await expect(stopAllSharing('A')).rejects.toThrow('offline');
  });
});
