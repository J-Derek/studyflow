import { describe, expect, it } from 'vitest';
import type { Assignment, CourseGrade, Note, StudySession } from '../types';
import { DEFAULT_COURSE_PARTS, courseSnapshot } from './shareCourse';

const course = { id: 'c1', courseCode: 'BIO 110', courseName: 'Cell Biology', credits: 3, targetLetter: '72', color: '#16A34A', assessments: [{ id: 'm', name: 'Midterm', weight: 40, score: 80 }, { id: 'f', name: 'Final', weight: 60 }] } as CourseGrade;
const items = {
  assignments: [
    { id: 'a1', title: 'Lab report', course: 'BIO 110', dueDate: '2030-01-15', status: 'pending', notes: 'my private thoughts', priority: 'high', progress: 0 },
    { id: 'a2', title: 'Essay', course: 'HIS 120', dueDate: '2030-01-10', status: 'pending', priority: 'low', progress: 0 },
    { id: 'a3', title: 'Quiz', kind: 'exam', course: 'bio 110', dueDate: '2030-01-01', status: 'completed', priority: 'low', progress: 100 }
  ] as Assignment[],
  sessions: [{ id: 's1', title: 'Lecture', course: 'BIO 110', dayOfWeek: 2, startTime: '10:00', endTime: '11:00', type: 'lecture' }] as StudySession[],
  notes: [
    { id: 'n1', title: 'Mitosis', body: 'Prophase', course: 'BIO 110', pinned: false, shareId: 'secret-share-id' },
    { id: 'n2', title: 'Other', body: 'x', course: 'HIS 120', pinned: false }
  ] as unknown as Note[]
};

describe('courseSnapshot', () => {
  it('by default has notes, deadlines and classes of this course only, and no grades', () => {
    const s = courseSnapshot(course, items, DEFAULT_COURSE_PARTS, null);
    expect(s.parts).toEqual(['notes', 'deadlines', 'classes']);
    expect(s.notes).toEqual([{ title: 'Mitosis', body: 'Prophase' }]);
    expect(s.deadlines).toEqual([
      { title: 'Quiz', dueDate: '2030-01-01', kind: 'exam', done: true },
      { title: 'Lab report', dueDate: '2030-01-15', kind: 'assignment', done: false }
    ]);
    expect(s.classes).toEqual([{ day: 2, start: '10:00', end: '11:00', type: 'lecture' }]);
    expect(s).not.toHaveProperty('grades');
    expect(s).not.toHaveProperty('sharedBy');
  });

  it('leaves out everything not ticked, and never ids, private assignment notes or share ids', () => {
    const s = courseSnapshot(course, items, ['deadlines'], null);
    expect(Object.keys(s).sort()).toEqual(['code', 'deadlines', 'name', 'parts']);
    const text = JSON.stringify(courseSnapshot(course, items, ['notes', 'deadlines', 'classes', 'grades'], null));
    for (const secret of ['my private thoughts', 'secret-share-id', '"a1"', '"n1"', '"s1"', '"c1"', '"m"']) expect(text).not.toContain(secret);
  });

  it('includes grades only when ticked, and the name only when given', () => {
    const s = courseSnapshot(course, items, ['grades'], '  Amina ');
    expect(s.grades).toEqual({ target: '72', assessments: [{ name: 'Midterm', weight: 40, score: 80 }, { name: 'Final', weight: 60 }] });
    expect(s.sharedBy).toBe('Amina');
    expect(courseSnapshot(course, items, [], null).parts).toEqual([]);
  });
});
