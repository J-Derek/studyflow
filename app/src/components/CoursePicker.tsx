import React, { useState } from 'react';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { confirmAction } from '../lib/confirm';
import { courseKey, courseLabel, courseOf, newCourseFromCode } from '../utils/courses';

const ADD = '__add';
const TYPED = '__typed';

/**
 * Picks the course from the student's course list. "Other" is for work with no course, and "Add a course" adds one inline, so a new
 * student is never stuck. A course typed there that is not in the list is offered once as a new course; declined, the item keeps the
 * text and is filed under Other. Items saved before keep their typed course (shown as it is when it matches no course).
 */
export const CoursePicker: React.FC<{ id?: string; value: string; onChange: (course: string) => void; className: string; maxLength: number }> = ({
  id,
  value,
  onChange,
  className,
  maxLength
}) => {
  const courses = useStudyFlowStore((s) => s.grades);
  const addCourseGrade = useStudyFlowStore((s) => s.addCourseGrade);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  // "General" is what work saved without a course carries: it is no course
  const typed = courseKey(value) === 'general' ? '' : value.trim();
  const current = typed ? courseOf(typed, courses) : null;

  const add = async () => {
    const text = draft.trim();
    if (!text) return;
    const existing = courseOf(text, courses);
    if (existing) onChange(existing.courseCode);
    else if (await confirmAction({ title: `Add ${text} to your courses?`, body: 'Cancel keeps it under Other.', confirmLabel: 'Add course' })) {
      const course = newCourseFromCode(text);
      addCourseGrade(course);
      onChange(course.courseCode);
    } else onChange(text);
    setDraft('');
    setAdding(false);
  };

  return (
    <>
      <select
        id={id}
        value={current ? current.id : typed ? TYPED : ''}
        onChange={(e) => {
          const v = e.target.value;
          if (v === ADD) setAdding(true);
          else if (v !== TYPED) onChange(courses.find((c) => c.id === v)?.courseCode ?? '');
        }}
        className={`${className} min-h-[44px] md:min-h-0`}
      >
        <option value="">Other (no course)</option>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>
            {courseLabel(c)}
          </option>
        ))}
        {typed && !current && <option value={TYPED}>{typed} (under Other)</option>}
        <option value={ADD}>+ Add a course…</option>
      </select>
      {adding && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input
            type="text"
            aria-label="New course"
            placeholder="e.g. CS 101"
            maxLength={maxLength}
            value={draft}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault(); // the form around it must not save yet
              void add();
            }}
            className={`${className} flex-1 min-w-[8rem]`}
          />
          <button
            type="button"
            onClick={() => void add()}
            disabled={!draft.trim()}
            className="min-h-[44px] px-3 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium disabled:opacity-40 cursor-pointer"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft('');
              setAdding(false);
            }}
            className="min-h-[44px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}
    </>
  );
};
