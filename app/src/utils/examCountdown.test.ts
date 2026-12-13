import { describe, expect, it } from 'vitest';
import type { Assignment, StudySession } from '../types';
import { selectUpcomingExams } from './examCountdown';

const asg = (overrides: Partial<Assignment>): Assignment => ({
  id: 'a1',
  title: 'Final Exam',
  course: 'ACS 441',
  dueDate: '2026-12-14',
  dueTime: '09:00',
  priority: 'high',
  status: 'pending',
  progress: 0,
  kind: 'exam',
  createdAt: '2026-12-01T00:00:00Z',
  ...overrides
});

describe('selectUpcomingExams', () => {
  it('picks unfinished exams in the next 21 days, pairs timetable room, and ignores regular tasks or distant exams', () => {
    const items: Assignment[] = [
      asg({ id: 'e1', title: 'HCI Paper', course: 'ACS 441', dueDate: '2026-12-14', dueTime: '09:00' }),
      asg({ id: 'e2', title: 'Networks Exam', course: 'ACS 443', dueDate: '2026-12-10', dueTime: '14:00' }),
      asg({ id: 'hw', title: 'Lab sheet', kind: 'assignment', dueDate: '2026-12-11' }),
      asg({ id: 'done', title: 'Done exam', status: 'completed', dueDate: '2026-12-12' }),
      asg({ id: 'far', title: 'Next month exam', dueDate: '2027-01-20' })
    ];
    const sessions: StudySession[] = [
      {
        id: 's1',
        title: 'HCI Paper',
        course: 'ACS 441',
        dayOfWeek: 1,
        date: '2026-12-14',
        startTime: '09:00',
        endTime: '11:00',
        type: 'exam',
        location: 'LT 2'
      }
    ];

    const out = selectUpcomingExams(items, sessions, '2026-12-10', 21);
    expect(out.map((x) => x.assignment.id)).toEqual(['e2', 'e1']);
    expect(out[0]?.countdownLabel).toBe('Today');
    expect(out[1]?.countdownLabel).toBe('in 4d');
    expect(out[1]?.venue).toBe('LT 2');
  });
});
