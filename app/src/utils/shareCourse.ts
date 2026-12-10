import type { Assignment, CourseGrade, Note, StudySession } from '../types';
import { belongsToCourse } from './courses';
import { kindOf } from './kinds';
import { MAX_SHARED_BY, cleanSharedText } from './shareNote';

/** What a student can choose to put in a course link. Grades are left out unless they tick them; files are never included. */
export const COURSE_PARTS = ['notes', 'deadlines', 'classes', 'grades'] as const;
export type CoursePart = (typeof COURSE_PARTS)[number];
export const DEFAULT_COURSE_PARTS: CoursePart[] = ['notes', 'deadlines', 'classes'];

// The caps the rules enforce (firestore.rules, isValidSharedCourse), and a body cap that keeps 50 notes well under 1 MB.
const MAX_NOTES = 50;
const MAX_DEADLINES = 200;
const MAX_CLASSES = 100;
const MAX_NOTE_BODY = 15000;

export interface SharedCourseData {
  code: string;
  name: string;
  parts: CoursePart[];
  sharedBy?: string;
  notes?: { title: string; body: string }[];
  deadlines?: { title: string; dueDate: string; kind: string; done: boolean }[];
  classes?: { day: number; date?: string; start: string; end: string; type: string; mode?: 'physical' | 'online'; location?: string }[];
  grades?: { target: string; assessments: { name: string; weight: number; score?: number }[] };
}

/**
 * The read-only copy of one course that goes out in a link: only the parts that were ticked, and inside them only what a friend needs
 * to read. No ids, no uid or email, no private writing (an assignment's own notes, drafts) and no files.
 */
export function courseSnapshot(
  course: CourseGrade,
  items: { assignments: Assignment[]; sessions: StudySession[]; notes: Note[] },
  parts: Iterable<CoursePart>,
  sharedBy: string | null
): SharedCourseData {
  const chosen = COURSE_PARTS.filter((p) => new Set(parts).has(p));
  const mine = <T extends { course: string }>(list: T[]) => list.filter((x) => belongsToCourse(x.course, course));
  const name = sharedBy ? cleanSharedText(sharedBy, MAX_SHARED_BY).trim() : '';
  const out: SharedCourseData = {
    code: cleanSharedText(course.courseCode, 20).trim() || 'Course',
    name: cleanSharedText(course.courseName, 80).trim(),
    parts: chosen,
    ...(name ? { sharedBy: name } : {})
  };
  if (chosen.includes('notes'))
    out.notes = mine(items.notes)
      .slice(0, MAX_NOTES)
      .map((n) => ({ title: cleanSharedText(n.title, 200).trim() || 'Untitled note', body: cleanSharedText(n.body, MAX_NOTE_BODY) }));
  if (chosen.includes('deadlines'))
    out.deadlines = mine(items.assignments)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, MAX_DEADLINES)
      .map((a) => ({ title: cleanSharedText(a.title, 200), dueDate: a.dueDate, kind: kindOf(a), done: a.status === 'completed' }));
  if (chosen.includes('classes'))
    out.classes = mine(items.sessions)
      .slice(0, MAX_CLASSES)
      .map((s) => ({
        day: s.dayOfWeek,
        ...(s.date ? { date: s.date } : {}),
        start: s.startTime,
        end: s.endTime,
        type: s.type,
        ...(s.mode ? { mode: s.mode } : {}),
        ...(s.location?.trim() ? { location: cleanSharedText(s.location, 300).trim() } : {})
      }));
  if (chosen.includes('grades'))
    out.grades = {
      target: course.targetLetter,
      assessments: course.assessments.map((a) => ({ name: cleanSharedText(a.name, 80), weight: a.weight, ...(a.score !== undefined ? { score: a.score } : {}) }))
    };
  return out;
}
