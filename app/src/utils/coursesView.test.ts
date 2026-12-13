import { describe, expect, it } from 'vitest';
import { COURSES_VIEW_KEY, courseSectionPlan, readCoursesView, saveCoursesView } from './coursesView';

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

describe('courseSectionPlan', () => {
  it('puts today classes and pending deadlines first, keeping active sections open', () => {
    const plan = courseSectionPlan({
      hasClassesToday: true,
      pendingCount: 2,
      notesCount: 1,
      filesVisible: true,
      hasGrades: true,
      classesCount: 2
    });
    expect(plan.order).toEqual(['classes', 'deadlines', 'notes', 'files', 'links', 'grades']);
    expect(plan.open).toEqual({ classes: true, deadlines: true, notes: true, files: true, links: false, grades: false });
  });

  it('puts Notes first and collapses empty/unused sections when nothing is due', () => {
    const plan = courseSectionPlan({
      hasClassesToday: false,
      pendingCount: 0,
      notesCount: 2,
      filesVisible: false,
      hasGrades: false,
      classesCount: 0
    });
    expect(plan.order).toEqual(['notes', 'deadlines', 'links', 'grades', 'classes']);
    expect(plan.open).toEqual({ classes: false, deadlines: false, notes: true, files: false, links: false, grades: false });
  });
});
