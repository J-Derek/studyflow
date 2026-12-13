import type { StudySession } from '../types';

/** One class as Kai read it. Anything it was unsure of is blank until the student fills it in. */
export interface KaiClass {
  title: string;
  course: string;
  day: number | null; // 0 = Sunday, as in StudySession
  start: string;
  end: string;
  location: string;
}

export const isComplete = (c: KaiClass) => !!c.title.trim() && c.day !== null && !!c.start && !!c.end && c.start < c.end;

export const toSession = (c: KaiClass): Omit<StudySession, 'id'> => ({
  title: c.title.trim(),
  course: c.course.trim(),
  dayOfWeek: c.day ?? 0,
  startTime: c.start,
  endTime: c.end,
  type: 'lecture',
  ...(c.location.trim() ? { location: c.location.trim() } : {})
});
