import React, { useMemo } from 'react';
import { CalendarClock, ChevronRight } from 'lucide-react';
import type { Assignment, StudySession } from '../types';
import { assignmentPath, navigate } from '../lib/route';
import { selectUpcomingExams } from '../utils/examCountdown';

interface ExamCountdownStripProps {
  assignments: Assignment[];
  sessions: StudySession[];
}

/**
 * Calm pinned exam countdown strip shown on Today and Courses whenever unfinished exams exist within the next 21 days,
 * keeping high-stakes exams separated from everyday homework.
 */
export const ExamCountdownStrip: React.FC<ExamCountdownStripProps> = ({ assignments, sessions }) => {
  const exams = useMemo(() => selectUpcomingExams(assignments, sessions), [assignments, sessions]);
  if (exams.length === 0) return null;

  return (
    <section
      aria-label="Upcoming exams"
      data-testid="exam-countdown-strip"
      className="rounded-xl border border-amber-300/70 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/25 px-3.5 py-2.5 space-y-2"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-900 dark:text-amber-200">
          <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Upcoming exams ({exams.length})</span>
        </div>
        <span className="text-xs text-amber-800/80 dark:text-amber-300/80">Next 21 days</span>
      </div>

      <ul className="divide-y divide-amber-200/60 dark:divide-amber-900/50">
        {exams.map(({ assignment, daysAway, countdownLabel, whenLabel, venue }) => {
          const code = assignment.course.split('—')[0]!.trim();
          return (
            <li key={assignment.id}>
              <button
                type="button"
                onClick={() => navigate(assignmentPath(assignment.id))}
                className="w-full min-h-[44px] py-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-left text-sm hover:underline underline-offset-2 cursor-pointer"
              >
                <span className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded text-xs font-semibold tabular-nums bg-amber-100 dark:bg-amber-900/50 text-amber-950 dark:text-amber-100">
                    {code}
                  </span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100 [overflow-wrap:anywhere]">{assignment.title}</span>
                </span>
                <span className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-zinc-700 dark:text-zinc-300 ml-auto">
                  <span
                    className={`font-semibold ${
                      daysAway <= 3 ? 'text-rose-700 dark:text-rose-300' : 'text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    {countdownLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{whenLabel}</span>
                  {venue && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium">{venue}</span>
                    </>
                  )}
                  <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};
