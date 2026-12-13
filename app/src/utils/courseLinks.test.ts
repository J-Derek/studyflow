import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addResourceLink,
  clearAllResourceLinks,
  extractYouTubeId,
  listResourceLinks,
  removeResourceLink
} from './courseLinks';

describe('courseLinks', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k), clear: () => data.clear(), key: (i: number) => [...data.keys()][i] ?? null, get length() { return data.size; } });
    clearAllResourceLinks();
  });

  it('extracts valid 11-char YouTube IDs and rejects non-YouTube domains', () => {
    expect(extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeId('https://evil-youtube.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(extractYouTubeId('javascript:alert(1)')).toBeNull();
  });

  it('stores, scopes, and removes course and note links cleanly', () => {
    const added = addResourceLink(
      { url: 'https://youtu.be/dQw4w9WgXcQ', title: 'HCI Lecture 4', courseCode: 'ACS 441' },
      'user:u1'
    );
    expect(added.youtubeId).toBe('dQw4w9WgXcQ');
    expect(listResourceLinks({ courseCode: 'acs441' }, 'user:u1')).toHaveLength(1);
    expect(listResourceLinks({ courseCode: 'acs441' }, 'user:u2')).toHaveLength(0);

    removeResourceLink(added.id, 'user:u1');
    expect(listResourceLinks({ courseCode: 'acs441' }, 'user:u1')).toHaveLength(0);
  });
});
