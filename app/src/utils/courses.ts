import type { Assignment, CourseGrade, Note, StudySession } from '../types';
import { calculateCoursePercentage } from './academicCalculations';
import { selectPendingDeadlines } from './calendarMonth';

/**
 * A course is the record already kept under Grades (code, name, credits, assessments). Work, classes and notes name their course as free
 * text such as "CS 301" or "CS 301 — Algorithms", so they are matched to a course by the code before the dash, ignoring capitals and spaces
 * at the ends. That also covers everything entered before Courses existed. (Storing a course id on each item is possible later; it would
 * only matter when a course is renamed.)
 */
export function courseKey(text: string): string {
  return text.split('—')[0]!.replace(/\s+/g, '').toLowerCase();
}

/** An item belongs to a course when the text it carries is the course's code or its name (students type either, or "code — name"). */
export function belongsToCourse(itemCourse: string, course: Pick<CourseGrade, 'courseCode'> & Partial<Pick<CourseGrade, 'courseName'>>): boolean {
  const key = courseKey(itemCourse);
  if (key === '') return false;
  const whole = itemCourse.replace(/\s+/g, '').toLowerCase();
  return key === courseKey(course.courseCode) || key === courseKey(course.courseName ?? '') || whole === courseKey(course.courseName ?? '');
}

export interface CourseSummary {
  pending: Assignment[];
  done: Assignment[];
  nextDeadline: Assignment | null;
  classes: StudySession[];
  notes: Note[];
  /** The grade so far as a percentage, or null when nothing is graded yet. */
  gradePct: number | null;
}

export function courseSummary(course: CourseGrade, items: { assignments: Assignment[]; sessions: StudySession[]; notes: Note[] }): CourseSummary {
  const mine = items.assignments.filter((a) => belongsToCourse(a.course, course));
  const pending = selectPendingDeadlines(mine);
  const { currentPct, gradedWeight } = calculateCoursePercentage(course);
  return {
    pending,
    done: mine.filter((a) => a.status === 'completed'),
    nextDeadline: pending[0] ?? null,
    classes: items.sessions.filter((s) => belongsToCourse(s.course, course)).sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)),
    notes: items.notes.filter((n) => belongsToCourse(n.course, course)),
    gradePct: gradedWeight > 0 ? Math.round(currentPct * 10) / 10 : null
  };
}

/** The course codes already in use, for suggestions in the forms (no repeats, in the order first seen). */
export function knownCourseCodes(courses: CourseGrade[], texts: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...courses.map((c) => c.courseCode), ...texts]) {
    const code = raw.split('—')[0]!.trim();
    const key = courseKey(code);
    if (key && !seen.has(key)) {
      seen.add(key);
      out.push(code);
    }
  }
  return out;
}

/** Courses that items carry but that have no Courses entry yet (not "General", no repeats), so the page can say what is missing. */
export function unlistedCourses(courses: CourseGrade[], texts: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of texts) {
    const code = raw.split('—')[0]!.trim();
    const key = courseKey(code);
    if (!key || key === 'general' || seen.has(key)) continue;
    seen.add(key);
    if (!courses.some((c) => belongsToCourse(raw, c))) out.push(code);
  }
  return out;
}

/** The course an item's text belongs to, among the student's courses (first match), or null: the item is filed under Other. */
export function courseOf(itemCourse: string, courses: CourseGrade[]): CourseGrade | null {
  return courses.find((c) => belongsToCourse(itemCourse, c)) ?? null;
}

export interface CourseGroup<T> {
  /** The course's id, or "other". */
  key: string;
  /** The heading: the course code (and its name when it has one of its own), or "Other". */
  label: string;
  items: T[];
}

/**
 * Items under their course heading, in the order of the student's course list, with everything that has no course or one that is not in
 * the list (typed before, or its course deleted) under "Other" at the end. Items keep their order within a group; empty groups are left out.
 */
export function groupByCourse<T extends { course: string }>(items: T[], courses: CourseGrade[]): CourseGroup<T>[] {
  const byId = new Map<string, T[]>();
  const other: T[] = [];
  for (const item of items) {
    const c = courseOf(item.course, courses);
    if (!c) other.push(item);
    else byId.set(c.id, [...(byId.get(c.id) ?? []), item]);
  }
  const groups: CourseGroup<T>[] = courses
    .filter((c) => byId.has(c.id))
    .map((c) => ({ key: c.id, label: courseLabel(c), items: byId.get(c.id)! }));
  if (other.length > 0) groups.push({ key: 'other', label: 'Other', items: other });
  return groups;
}

/** "CS 301 Algorithms", or just the code when the name repeats it. */
export function courseLabel(c: Pick<CourseGrade, 'courseCode' | 'courseName'>): string {
  return c.courseName && c.courseName.toUpperCase() !== c.courseCode.toUpperCase() ? `${c.courseCode} ${c.courseName}` : c.courseCode;
}

/** A course added from just its code (a course picker, or "Add these courses"), with the same starting set-up as Add course. */
export function newCourseFromCode(code: string): Omit<CourseGrade, 'id'> {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    courseCode: code.trim().toUpperCase().slice(0, 20),
    courseName: code.trim().slice(0, 80),
    credits: 3,
    targetLetter: 'A',
    color: '#4F46E5',
    assessments: [
      { id: `a-${stamp}-1`, name: 'Midterm exam', weight: 30, score: undefined },
      { id: `a-${stamp}-2`, name: 'Coursework', weight: 30, score: undefined },
      { id: `a-${stamp}-3`, name: 'Final exam', weight: 40, score: undefined }
    ]
  };
}
