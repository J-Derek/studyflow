import { describe, expect, it } from 'vitest';
import type { Assignment, CourseGrade, Note, StudySession } from '../types';
import { belongsToCourse, courseKey, courseLabel, courseSummary, groupByCourse, knownCourseCodes, newCourseFromCode, unlistedCourses } from './courses';

const course = (over: Partial<CourseGrade> = {}): CourseGrade => ({
  id: 'g1', courseCode: 'CS 301', courseName: 'Algorithms', credits: 3, targetLetter: 'A', color: '#4F46E5',
  assessments: [{ id: 'm', name: 'Midterm', weight: 40, score: 80 }, { id: 'f', name: 'Final', weight: 60 }], ...over
});
const asg = (over: Partial<Assignment>): Assignment => ({ id: 'a', title: 'T', course: 'CS 301', dueDate: '2026-11-20', priority: 'medium', status: 'pending', progress: 0, createdAt: 'z', ...over });
const ses = (over: Partial<StudySession>): StudySession => ({ id: 's', title: 'Class', course: 'CS 301', dayOfWeek: 1, startTime: '10:00', endTime: '11:00', type: 'lecture', ...over });
const note = (over: Partial<Note>): Note => ({ id: 'n', title: 'N', body: '', course: 'CS 301', pinned: false, createdAt: 'z', editedAt: 'z', ...over });

describe('matching an item to a course', () => {
  it('compares the code before the dash, ignoring capitals and spaces', () => {
    expect(courseKey('  CS   301 — Algorithms ')).toBe('cs301');
    expect(courseKey('ACS400')).toBe('acs400');
    expect(courseKey('ACS 400')).toBe('acs400');
    expect(belongsToCourse('ACS400', course({ courseCode: 'ACS 400' }))).toBe(true);
    expect(belongsToCourse('ACS 400', course({ courseCode: 'ACS400' }))).toBe(true);
    expect(belongsToCourse('cs 301', course())).toBe(true);
    expect(belongsToCourse('CS 301 — Algorithms', course())).toBe(true);
    expect(belongsToCourse('CS 302', course())).toBe(false);
    expect(belongsToCourse('', course())).toBe(false);
    expect(belongsToCourse('CS 301', course({ courseCode: '' }))).toBe(false);
  });
});

describe('courseSummary', () => {
  it('collects pending and done work, classes in week order, notes and the grade so far', () => {
    const s = courseSummary(course(), {
      assignments: [
        asg({ id: 'late', dueDate: '2026-12-01' }),
        asg({ id: 'soon', dueDate: '2026-11-10', kind: 'exam' }),
        asg({ id: 'done', status: 'completed', progress: 100 }),
        asg({ id: 'other', course: 'LAW 101' })
      ],
      sessions: [ses({ id: 'wed', dayOfWeek: 3 }), ses({ id: 'mon-late', dayOfWeek: 1, startTime: '14:00' }), ses({ id: 'mon-early', dayOfWeek: 1, startTime: '08:00' }), ses({ id: 'x', course: 'LAW 101' })],
      notes: [note({ id: 'n1' }), note({ id: 'n2', course: 'LAW 101' })]
    });
    expect(s.pending.map((a) => a.id)).toEqual(['soon', 'late']);
    expect(s.nextDeadline?.id).toBe('soon');
    expect(s.done.map((a) => a.id)).toEqual(['done']);
    expect(s.classes.map((c) => c.id)).toEqual(['mon-early', 'mon-late', 'wed']);
    expect(s.notes.map((n) => n.id)).toEqual(['n1']);
    expect(s.gradePct).toBe(80);
  });
  it('has no grade yet when nothing is scored, and copes with an empty course', () => {
    const s = courseSummary(course({ assessments: [{ id: 'f', name: 'Final', weight: 100 }] }), { assignments: [], sessions: [], notes: [] });
    expect(s.gradePct).toBeNull();
    expect(s.nextDeadline).toBeNull();
    expect(s.pending).toEqual([]);
  });
});

describe('knownCourseCodes', () => {
  it('lists each code once, courses first, without the long name', () => {
    expect(knownCourseCodes([course()], ['cs 301', 'LAW 101 — Contracts', 'law 101', '', 'ACS 443'])).toEqual(['CS 301', 'LAW 101', 'ACS 443']);
  });
});

describe('matching by the course name as well as the code', () => {
  it('counts work typed as "Physics" for the course PHY 101 Physics', () => {
    const c = course({ courseCode: 'PHY 101', courseName: 'Physics' });
    expect(belongsToCourse('Physics', c)).toBe(true);
    expect(belongsToCourse('physics ', c)).toBe(true);
    expect(belongsToCourse('PHY 101', c)).toBe(true);
    expect(belongsToCourse('PHY 101 — Physics', c)).toBe(true);
    expect(belongsToCourse('Chemistry', c)).toBe(false);
    expect(belongsToCourse('Physics', course({ courseCode: 'PHY 101', courseName: '' }))).toBe(false);
  });
  it('shows up in the course summary', () => {
    const c = course({ courseCode: 'PHY 101', courseName: 'Physics' });
    const s = courseSummary(c, { assignments: [asg({ course: 'Physics' })], sessions: [ses({ course: 'Physics' })], notes: [note({ course: 'physics' })] });
    expect([s.pending.length, s.classes.length, s.notes.length]).toEqual([1, 1, 1]);
  });
});

describe('unlistedCourses', () => {
  it('names the courses used on items that have no Courses entry, once each, leaving out General and blanks', () => {
    const c = course({ courseCode: 'PHY 101', courseName: 'Physics' });
    const items = ['Physics', 'Chemistry', 'chemistry', 'General', '', 'BIO 200 — Cells', 'PHY 101'];
    expect(unlistedCourses([c], items)).toEqual(['Chemistry', 'BIO 200']);
    expect(unlistedCourses([], [])).toEqual([]);
  });
});

describe('grouping by course', () => {
  const cs = course();
  const law = course({ id: 'g2', courseCode: 'LAW 101', courseName: 'LAW 101' });
  const titles = (groups: ReturnType<typeof groupByCourse<Note>>) => groups.map((g) => [g.label, g.items.map((n) => n.title)]);

  it('puts items under their course in the course list order, keeps their order inside, and the rest under Other at the end', () => {
    const notes = [
      note({ id: '1', title: 'law first', course: 'law 101' }),
      note({ id: '2', title: 'no course', course: '' }),
      note({ id: '3', title: 'typed long ago', course: 'CS 301 — Algorithms' }),
      note({ id: '4', title: 'not a course', course: 'Physics' }),
      note({ id: '5', title: 'law second', course: 'LAW101' })
    ];
    expect(titles(groupByCourse(notes, [cs, law]))).toEqual([
      ['CS 301 Algorithms', ['typed long ago']],
      ['LAW 101', ['law first', 'law second']],
      ['Other', ['no course', 'not a course']]
    ]);
  });

  it('leaves out empty groups, and a deleted course sends its items to Other (nothing is lost)', () => {
    const notes = [note({ id: '1', title: 'a', course: 'CS 301' }), note({ id: '2', title: 'b', course: 'LAW 101' })];
    expect(titles(groupByCourse(notes, [cs, law]))).toEqual([['CS 301 Algorithms', ['a']], ['LAW 101', ['b']]]);
    expect(titles(groupByCourse(notes, [law]))).toEqual([['LAW 101', ['b']], ['Other', ['a']]]);
    expect(groupByCourse([], [cs])).toEqual([]);
  });

  it('a course added from a typed code gets the usual set-up and is found again by that text', () => {
    const added = { ...newCourseFromCode(' cs 450 '), id: 'n1' };
    expect(added).toMatchObject({ courseCode: 'CS 450', credits: 3, targetLetter: 'A' });
    expect(added.assessments.reduce((t, a) => t + a.weight, 0)).toBe(100);
    expect(belongsToCourse('cs 450', added)).toBe(true);
    expect(courseLabel(added)).toBe('CS 450');
  });
});
