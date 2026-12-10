import { describe, expect, it } from 'vitest';
import { courseFocusMinutes, formatFocusMinutes, readFocusByCourse, recordCourseFocus } from './focusCourses';

function memStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    }
  };
}

describe('focusCourses', () => {
  it('records and sums minutes by normalized course key, ignoring empty/general', () => {
    const s = memStorage();
    recordCourseFocus('ACS 211', 25, s);
    recordCourseFocus('acs211', 50, s);
    recordCourseFocus('General', 25, s);
    recordCourseFocus('', 25, s);
    expect(readFocusByCourse(s)).toEqual({ acs211: 75 });
    expect(courseFocusMinutes('ACS211', '', s)).toBe(75);
    expect(formatFocusMinutes(75)).toBe('1h 15m');
    expect(formatFocusMinutes(45)).toBe('45m');
  });
});
