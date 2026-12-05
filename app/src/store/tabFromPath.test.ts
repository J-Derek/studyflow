import { describe, expect, it } from 'vitest';
import { getPathFromTab, getTabFromPath } from './studyFlowStore';

describe('getTabFromPath', () => {
  it('knows the six pages, with or without a trailing slash or capitals', () => {
    expect(getTabFromPath('/')).toBe('dashboard');
    expect(getTabFromPath('')).toBe('dashboard');
    expect(getTabFromPath('/assignments')).toBe('assignments');
    expect(getTabFromPath('/Calendar/')).toBe('calendar');
    expect(getTabFromPath('/timer')).toBe('timer');
    expect(getTabFromPath('/courses')).toBe('courses');
    expect(getTabFromPath('/Grades/')).toBe('courses'); // the old address still works
    expect(getTabFromPath('/notes')).toBe('notes');
  });

  it("gives a note's own page (/notes/<id> and /notes/new) to the Notes tab", () => {
    expect(getTabFromPath('/notes/new')).toBe('notes');
    expect(getTabFromPath('/notes/abc123')).toBe('notes');
    expect(getTabFromPath('/notes/abc/more')).toBe('notfound');
  });

  it('says "notfound" for any other address instead of quietly showing Today', () => {
    expect(getTabFromPath('/nope')).toBe('notfound');
    expect(getTabFromPath('/assignments/123/more')).toBe('notfound');
    expect(getTabFromPath('/__/auth/handler')).toBe('notfound');
  });

  it("gives an assignment's own page to the Assignments tab", () => {
    expect(getTabFromPath('/assignments/123')).toBe('assignments');
    expect(getTabFromPath('/assignments/abc-DEF/')).toBe('assignments');
  });

  it('round-trips the six pages', () => {
    for (const tab of ['dashboard', 'assignments', 'calendar', 'timer', 'courses', 'notes'] as const) {
      expect(getTabFromPath(getPathFromTab(tab))).toBe(tab);
    }
  });
});
