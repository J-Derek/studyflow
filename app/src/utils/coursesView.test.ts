import { describe, expect, it } from 'vitest';
import { COURSES_VIEW_KEY, readCoursesView, saveCoursesView } from './coursesView';

function memStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v)
  };
}

describe('coursesView device preference', () => {
  it('is null until chosen, also for an unknown stored value, and never throws without storage', () => {
    const s = memStorage();
    expect(readCoursesView(s)).toBeNull();
    s.setItem(COURSES_VIEW_KEY, 'cards');
    expect(readCoursesView(s)).toBeNull();
    expect(readCoursesView(null)).toBeNull();
    expect(() => saveCoursesView('grid', null)).not.toThrow();
  });

  it('saves and reads back list and grid', () => {
    const s = memStorage();
    saveCoursesView('grid', s);
    expect(readCoursesView(s)).toBe('grid');
    saveCoursesView('list', s);
    expect(readCoursesView(s)).toBe('list');
  });
});
