import React from 'react';
import { CalendarClock, Check, ChevronRight, Clock, GraduationCap, NotebookPen, type LucideIcon } from 'lucide-react';
import type { SharedCourse } from '../services/sharedCourses';
import { NOTE_FORMAT, safeHref } from '../utils/miniMarkdown';
import { MiniMarkdown } from '../components/MiniMarkdown';
import { formatPercent } from '../utils/marks';

const formatDay = (iso: string) => {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};
// 7 Jan 2024 was a Sunday, so day 0..6 maps to Sunday..Saturday, the way classes store it.
const weekday = (day: number) => new Date(2024, 0, 7 + day).toLocaleDateString('en-GB', { weekday: 'long' });

const Section: React.FC<{ title: string; icon: LucideIcon; hasItems?: boolean; children: React.ReactNode }> = ({ title, icon: Icon, hasItems = true, children }) => (
  <details open={hasItems} className="group rounded-xl border border-zinc-200 dark:border-zinc-800 bg-surface-light dark:bg-surface-dark px-4 md:px-5">
    <summary className="flex items-center justify-between gap-2 min-h-[52px] cursor-pointer list-none [&::-webkit-details-marker]:hidden">
      <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900 dark:text-zinc-100">
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{title}</span>
        {!hasItems && <span className="text-xs font-normal text-zinc-600 dark:text-zinc-400">· Nothing here yet.</span>}
      </h2>
      <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-90" aria-hidden="true" />
    </summary>
    <div className="pb-4 md:pb-5 space-y-3">{children}</div>
  </details>
);

const empty = <p className="text-sm text-zinc-600 dark:text-zinc-400">Nothing here yet.</p>;

/** A course someone shared by link (/s/<id>): read-only, and only the parts they chose to share. */
export const SharedCourseView: React.FC<{ course: SharedCourse }> = ({ course }) => {
  const meta = [course.sharedBy ? `Shared by ${course.sharedBy}` : 'Shared', course.sharedAt ? formatDay(course.sharedAt) : ''].filter(Boolean).join(' · ');
  const { notes, deadlines, classes, grades } = course;
  return (
    <article className="w-full space-y-4 animate-fade-in pb-16">
      <header className="space-y-1">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{meta}</p>
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 [overflow-wrap:anywhere]">
          {course.code}
          {course.name && <span className="font-normal text-zinc-600 dark:text-zinc-400"> · {course.name}</span>}
        </h1>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">A read-only copy. Changes the owner makes later appear only when they update it.</p>
      </header>

      {course.parts.includes('deadlines') && (
        <Section title="Deadlines" icon={CalendarClock} hasItems={!!deadlines?.length}>
          {!deadlines?.length ? empty : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {deadlines.map((d, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className={`flex items-center gap-2 [overflow-wrap:anywhere] ${d.done ? 'text-zinc-600 dark:text-zinc-400 line-through' : 'text-zinc-900 dark:text-zinc-100'}`}>
                    {d.done && <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Done" />}
                    {d.title}
                  </span>
                  <span className="shrink-0 text-zinc-600 dark:text-zinc-400">{formatDay(d.dueDate)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {course.parts.includes('classes') && (
        <Section title="Classes" icon={Clock} hasItems={!!classes?.length}>
          {!classes?.length ? empty : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {classes.map((c, i) => {
                const href = c.mode === 'online' && c.location ? safeHref(c.location) : null;
                return (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm text-zinc-900 dark:text-zinc-100">
                    <span>{c.date ? formatDay(c.date) : weekday(c.day)}</span>
                    <span className="flex flex-wrap items-center gap-2 text-zinc-600 dark:text-zinc-400">
                      <span>
                        {c.start}–{c.end} · <span className="capitalize">{c.type}</span>
                      </span>
                      {c.mode === 'online' && <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">Online</span>}
                      {href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2">
                          Join
                        </a>
                      ) : c.location ? (
                        <span className="text-xs">{c.location}</span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      )}

      {course.parts.includes('grades') && (
        <Section title="Grades" icon={GraduationCap} hasItems={!!grades?.assessments?.length}>
          {grades?.target && <p className="text-sm text-zinc-700 dark:text-zinc-300">Target: {grades.target}</p>}
          {!grades?.assessments?.length ? empty : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {grades.assessments.map((a, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm text-zinc-900 dark:text-zinc-100">
                  <span className="[overflow-wrap:anywhere]">
                    {a.name} <span className="text-zinc-600 dark:text-zinc-400">({a.weight}%)</span>
                  </span>
                  <span className="shrink-0 tabular-nums">{typeof a.score === 'number' ? formatPercent(a.score) : '—'}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      {course.parts.includes('notes') && (
        <Section title="Notes" icon={NotebookPen} hasItems={!!notes?.length}>
          {!notes?.length ? empty : (
            <div className="space-y-2">
              {notes.map((n, i) => (
                <details key={i} className="group rounded-lg border border-zinc-200 dark:border-zinc-800">
                  <summary className="min-h-[44px] flex items-center px-3 text-sm font-medium text-zinc-900 dark:text-zinc-100 cursor-pointer [overflow-wrap:anywhere]">
                    {n.title}
                  </summary>
                  <div className="px-3 pb-3">
                    {n.body.trim() === '' ? <p className="text-sm text-zinc-600 dark:text-zinc-400">This note is empty.</p> : <MiniMarkdown text={n.body} format={NOTE_FORMAT} />}
                  </div>
                </details>
              ))}
            </div>
          )}
        </Section>
      )}
    </article>
  );
};
