import { describe, expect, it } from 'vitest';
import { NOTES_VIEW_KEY, readNotesView, saveNotesView } from './notesView';

function memStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v)
  };
}

describe('notesView device preference', () => {
  it('defaults to grid when nothing is saved or storage holds an unknown value', () => {
    const s = memStorage();
    expect(readNotesView(s)).toBe('grid');
    s.setItem(NOTES_VIEW_KEY, 'cards');
    expect(readNotesView(s)).toBe('grid');
  });

  it('saves and reads back list and grid', () => {
    const s = memStorage();
    saveNotesView('list', s);
    expect(readNotesView(s)).toBe('list');
    saveNotesView('grid', s);
    expect(readNotesView(s)).toBe('grid');
  });

  it('never throws when storage is unavailable', () => {
    expect(readNotesView(null)).toBe('grid');
    expect(() => saveNotesView('list', null)).not.toThrow();
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      }
    };
    expect(readNotesView(broken)).toBe('grid');
    expect(() => saveNotesView('list', broken)).not.toThrow();
  });
});
