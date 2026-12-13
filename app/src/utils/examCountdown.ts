import type { Assignment, StudySession } from '../types';
import { belongsToCourse } from './courses';
import { kindOf } from './kinds';
import { localDateISO } from './limits';

export interface UpcomingExamItem {
  assignment: Assignment;
  daysAway: number;
  countdownLabel: string;
  whenLabel: string;
  venue: string | null;
}

const DAY_MS = 86_400_000;

function parseYmd(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Selects unfinished `exam` items falling within [today, today + windowDays] (default 21 days),
 * sorted soonest first, enriched with countdown text and any matching Timetable exam room/venue.
 */
export function selectUpcomingExams(
  assignments: Assignment[],
  sessions: StudySession[] = [],
  todayIso = localDateISO(),
  windowDays = 21
): UpcomingExamItem[] {
  const today = parseYmd(todayIso);
  if (!today) return [];

  const matched: UpcomingExamItem[] = [];

  for (const a of assignments) {
    if (a.status === 'completed' || kindOf(a) !== 'exam') continue;
    const due = parseYmd(a.dueDate);
    if (!due) continue;
    const daysAway = Math.round((due.getTime() - today.getTime()) / DAY_MS);
    if (daysAway < 0 || daysAway > windowDays) continue;

    const countdownLabel = daysAway === 0 ? 'Today' : daysAway === 1 ? 'Tomorrow' : `in ${daysAway}d`;
    const weekday = due.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    const time = a.dueTime && a.dueTime !== '23:59' ? a.dueTime : '';
    const whenLabel = time ? `${weekday} · ${time}` : weekday;

    const session = sessions.find(
      (s) =>
        (s.date === a.dueDate || s.dayOfWeek === due.getDay()) &&
        (s.type === 'exam' || s.title.toLowerCase() === a.title.toLowerCase()) &&
        (a.course === 'General' || belongsToCourse(s.course, { courseCode: a.course }))
    );
    const venue = session?.mode === 'online' ? 'Online' : session?.location?.trim() || null;

    matched.push({ assignment: a, daysAway, countdownLabel, whenLabel, venue });
  }

  return matched.sort(
    (x, y) =>
      x.daysAway - y.daysAway ||
      (x.assignment.dueTime ?? '23:59').localeCompare(y.assignment.dueTime ?? '23:59') ||
      x.assignment.title.localeCompare(y.assignment.title)
  );
}
