import React, { useId, useState } from 'react';
import { useDialog } from '../lib/useDialog';
import { courseKey, unlistedCourses } from '../utils/courses';
import { Calculator, Sliders } from 'lucide-react';
import { useStudyFlowStore } from '../store/studyFlowStore';
import { GradingEditor } from '../components/GradingEditor';
import { LIMITS } from '../utils/limits';
import { percentageToGpa, calculateCoursePercentage, whatIfProjection, NOT_ENOUGH_GRADED } from '../utils/academicCalculations';
import { exactTarget, gradeLabel, overallResult, targetLabel, targetOptions } from '../utils/gradingScale';
import { formatMarks, formatPercent, marksToPercent, percentToMarks } from '../utils/marks';
import type { CourseGrade } from '../types';

/** The GPA summary above the course list: GPA (or average), credits and standing across every course. */
export const GpaStrip: React.FC = () => {
  const { grades, assignments, sessions, notes, user } = useStudyFlowStore();
  const scale = user.gradingScale ?? 'us4';
  const { value: termGpa, totalCredits, hasData: hasGpa, withheld, unit, standing, standingNote } = overallResult(grades, scale);
  const ownCourses = grades.filter((c) => !c.sample);
  const gradedCourses = ownCourses.filter((c) => c.credits > 0 && Number.isFinite(c.credits) && calculateCoursePercentage(c).gradedWeight > 0).length;
  const unaddedCount = unlistedCourses(grades, [
    ...assignments.filter((a) => !a.sample).map((a) => a.course),
    ...sessions.filter((s) => !s.sample).map((s) => s.course),
    ...notes.map((n) => n.course)
  ]).length;
  const totalKnownCourses = ownCourses.length + unaddedCount;
  const coverageNote =
    hasGpa && totalKnownCourses > gradedCourses
      ? `Based on ${gradedCourses} of ${totalKnownCourses} ${totalKnownCourses === 1 ? 'course' : 'courses'} with graded work. `
      : '';
  const shown = hasGpa && !withheld;
  const cell = 'p-3 md:p-4 min-w-0';
  const label = 'block text-xs font-medium text-zinc-600 dark:text-zinc-400';
  const value = 'block mt-1 text-2xl md:text-3xl tabular-nums font-semibold text-zinc-900 dark:text-zinc-50';
  return (
    <section aria-label="GPA summary" className="rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-surface-light dark:bg-surface-dark">
      <div className="grid grid-cols-3 divide-x divide-zinc-200/80 dark:divide-zinc-800/80">
        <div className={cell}>
          <span className={label}>{scale === 'us4' ? 'Projected GPA' : 'Average so far'}</span>
          <span className={value}>{shown ? termGpa : '—'}</span>
          {shown && <span className="block text-xs text-zinc-600 dark:text-zinc-400">{unit}</span>}
        </div>
        <div className={cell}>
          <span className={label}>Credits</span>
          <span className={value}>{totalCredits}</span>
          <span className="block text-xs text-zinc-600 dark:text-zinc-400">{scale === 'us4' ? 'counted in GPA' : 'counted in your average'}</span>
        </div>
        <div className={cell}>
          <span className={label}>Projected standing</span>
          <span className="block mt-1 text-sm md:text-base font-semibold text-zinc-900 dark:text-zinc-50 [overflow-wrap:anywhere]">{hasGpa && standing ? standing : '—'}</span>
        </div>
      </div>
      <p className="px-3 md:px-4 pb-3 text-xs text-zinc-600 dark:text-zinc-400">
        {!hasGpa ? 'Enter a score for any assessment to see it.' : `${coverageNote}${withheld ? NOT_ENOUGH_GRADED : standingNote}`}
      </p>
    </section>
  );
};

/** What-if for one course: a score on the next assessment that has none yet. */
const WhatIf: React.FC<{ course: CourseGrade }> = ({ course }) => {
  const { user } = useStudyFlowStore();
  const scale = user.gradingScale ?? 'us4';
  const [simulatedFinalScore, setSimulatedFinalScore] = useState<number>(85);
  const projection = whatIfProjection(course, simulatedFinalScore);
  const simCoursePct = projection?.pct ?? 0;
  const upcomingAssessment = projection?.upcoming;
  const upcomingWeight = upcomingAssessment?.weight ?? 0;
  const simulatedMarks = percentToMarks(simulatedFinalScore, upcomingWeight);

  // Every assessment already has a score: there is nothing to try, so say the result plainly instead of showing a slider that changes nothing.
  if (projection && !projection.upcoming && course.assessments.length === 0) {
    return (
      <p data-testid="what-if-no-assessments" className="text-sm text-zinc-700 dark:text-zinc-300">
        {course.courseCode} has no assessments yet. Use <strong>Edit grading</strong> below to add them, then try a score here.
      </p>
    );
  }
  if (projection && !projection.upcoming) {
    return (
      <div data-testid="what-if-all-graded" className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-850 border border-zinc-200/80 dark:border-zinc-800 text-sm text-zinc-800 dark:text-zinc-200">
        Every assessment in {course.courseCode} has a score, so there is nothing left to try. Your result is{' '}
        <strong className="tabular-nums">{projection.pct.toFixed(1)}%</strong> ({gradeLabel(scale, projection.pct)}). To change it, edit a score above.
      </div>
    );
  }
  // Closed until asked for: most visits are to enter a mark, not to try one.
  return (
    <details data-testid="what-if" className="px-4 rounded-xl bg-surface-light dark:bg-surface-dark border border-zinc-200/80 dark:border-zinc-800/80 [&[open]]:pb-4 [&[open]>summary]:mb-3">
      <summary className="flex items-center gap-2.5 min-h-[44px] cursor-pointer text-xs font-semibold text-zinc-900 dark:text-zinc-100">
        <Calculator className="h-4 w-4 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
        What-if calculator
      </summary>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
        <div className="md:col-span-2 space-y-3">
          <div className="flex items-center justify-between gap-3 text-xs">
            <label className="text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <Sliders className="h-3.5 w-3.5 text-blue-600" />
              <span>
                Simulated Score on{' '}
                <strong className="text-zinc-900 dark:text-white">
                  {upcomingAssessment?.name} ({upcomingAssessment?.weight}% weight)
                </strong>
              </span>
            </label>
            <span className="shrink-0 whitespace-nowrap tabular-nums text-xl font-semibold text-blue-600 dark:text-blue-400">
              {formatMarks(simulatedMarks)} / {formatMarks(upcomingWeight)}
            </span>
          </div>
          <input
            type="range"
            aria-label={`Marks on the next assessment, out of ${formatMarks(upcomingWeight)}`}
            min="0"
            max={upcomingWeight}
            step="any"
            value={simulatedMarks}
            onChange={(e) => setSimulatedFinalScore(marksToPercent(Number(e.target.value), upcomingWeight))}
            className="w-full h-11 md:h-1 py-[20px] md:py-0 bg-clip-content bg-zinc-200 dark:bg-zinc-700 rounded-lg appearance-none cursor-pointer accent-blue-600"
          />
          <div className="flex justify-between text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
            <span>0</span>
            <span>{formatMarks(upcomingWeight / 2)}</span>
            <span>{formatMarks(upcomingWeight)}</span>
          </div>
        </div>

        {/* Projected Result Callout */}
        <div className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-850 border border-zinc-200/80 dark:border-zinc-800 text-center space-y-1">
          <p className="text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
            If you score {formatMarks(simulatedMarks)} out of {formatMarks(upcomingWeight)}
          </p>
          <div className="flex items-center justify-center gap-2">
            <span className="text-3xl tabular-nums font-semibold text-zinc-900 dark:text-white ">{simCoursePct.toFixed(1)}%</span>
            <span className="text-sm tabular-nums font-semibold px-2 py-0.5 rounded bg-blue-600 text-white">{gradeLabel(scale, simCoursePct)}</span>
          </div>
          {projection && (
            <p data-testid="what-if-basis" className="text-xs text-zinc-700 dark:text-zinc-300">
              {projection.upcoming
                ? `Counts the ${projection.basedOnWeight}% of the course that is graded or being tried here.`
                : `Based on all ${projection.basedOnWeight}% of the course, which is already graded.`}
              {projection.restUngradedWeight > 0 ? ` The other ${projection.restUngradedWeight}% has no score yet and is not in this number.` : ''}
            </p>
          )}
          <p className="text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
            {scale === 'us4' ? `Grade points at this score: ${percentageToGpa(simCoursePct).toFixed(1)} · ` : ''}Your target: {targetLabel(scale, course.targetLetter)}
          </p>
        </div>
      </div>
    </details>
  );
};

/** One course's grades: score boxes, weights, grading editor, what-if for this course, and delete. Shown on the course detail. */
export const CourseGrades: React.FC<{ course: CourseGrade }> = ({ course }) => {
  const { updateAssessmentScore, setCourseAssessments } = useStudyFlowStore();
  const [editing, setEditing] = useState(false);
  // Which score box was just given a number outside 0 to 100 (it is held to the nearest end, and the student is told)
  const [outOfRange, setOutOfRange] = useState<{ id: string; to: number } | null>(null);
  // What is typed in a marks box while it has focus ("2." stays "2." until the student leaves it)
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const { gradedWeight } = calculateCoursePercentage(course);

  return (
    <div className="space-y-4">
      {editing ? (
        <GradingEditor
          course={course}
          onCancel={() => setEditing(false)}
          onSave={(next) => {
            setCourseAssessments(course.id, next);
            setEditing(false);
          }}
        />
      ) : (
        <div className="space-y-1.5">
          <p className="text-xs tabular-nums text-zinc-600 dark:text-zinc-400">{gradedWeight}% graded</p>
          <div className="space-y-1">
            {course.assessments.map((a) => {
              const noWeight = a.weight <= 0;
              const shown = drafts[a.id] ?? (a.score !== undefined ? formatMarks(percentToMarks(a.score, a.weight)) : '');
              return (
                <React.Fragment key={a.id}>
                  <div className="flex items-center justify-between p-1.5 rounded-md bg-zinc-50/60 dark:bg-zinc-850/60 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-zinc-700 dark:text-zinc-300">{a.name}</span>
                      <span className="text-xs tabular-nums text-zinc-600 dark:text-zinc-400">({a.weight}%)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        aria-label={`Marks for ${a.name}, out of ${formatMarks(a.weight)}`}
                        aria-describedby={noWeight ? `weight-note-${a.id}` : undefined}
                        min="0"
                        max={a.weight}
                        step="any"
                        inputMode="decimal"
                        disabled={noWeight}
                        value={shown}
                        placeholder="—"
                        onChange={(e) => {
                          const raw = e.target.value;
                          const typed = raw === '' ? undefined : Number(raw);
                          const marks = typed !== undefined && Number.isFinite(typed) ? Math.min(a.weight, Math.max(0, typed)) : undefined;
                          if (marks !== undefined && marks !== typed) {
                            setOutOfRange({ id: a.id, to: marks });
                            setDrafts((d) => ({ ...d, [a.id]: formatMarks(marks) }));
                          } else {
                            setOutOfRange((cur) => (cur?.id === a.id ? null : cur));
                            setDrafts((d) => ({ ...d, [a.id]: raw }));
                          }
                          updateAssessmentScore(course.id, a.id, marks === undefined ? undefined : marksToPercent(marks, a.weight));
                        }}
                        onBlur={() =>
                          setDrafts((d) => {
                            const next = { ...d };
                            delete next[a.id];
                            return next;
                          })
                        }
                        className="min-h-[44px] md:min-h-0 w-16 md:w-14 px-1.5 py-0.5 text-right tabular-nums text-xs font-semibold rounded border border-zinc-200 dark:border-zinc-700 bg-surface-light dark:bg-zinc-900 text-zinc-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
                      />
                      <span className="text-xs tabular-nums text-zinc-600 dark:text-zinc-400">/ {formatMarks(a.weight)}</span>
                      {a.score !== undefined && <span className="text-xs tabular-nums text-zinc-600 dark:text-zinc-400">= {formatPercent(a.score)}%</span>}
                    </div>
                  </div>
                  {noWeight && (
                    <p id={`weight-note-${a.id}`} className="px-1.5 pb-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {a.name} has 0% weight, so there are no marks to enter.
                    </p>
                  )}
                  {outOfRange?.id === a.id && (
                    <p role="status" data-testid="score-range-note" className="px-1.5 pb-1 text-xs text-zinc-700 dark:text-zinc-300">
                      {a.name} is marked out of {formatMarks(a.weight)}, so it was set to {formatMarks(outOfRange.to)}.
                    </p>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      <WhatIf course={course} />

      <div className="flex items-center justify-between text-xs">
        {!editing ? (
          <button type="button" onClick={() => setEditing(true)} className="text-zinc-700 dark:text-zinc-300 font-medium hover:underline min-h-[44px] cursor-pointer">
            Edit grading
          </button>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
};

/** The Add course dialog. Opened from the Courses header or the empty list; refuses a code already in the list. */
/** The target list's last choice: type an exact percentage instead of picking a grade. */
const EXACT = 'exact';

export const AddCourseDialog: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { grades, user, addCourseGrade } = useStudyFlowStore();
  const addTitleId = useId();
  const dialogRef = useDialog(open, onClose);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCredits, setNewCredits] = useState(4);
  const [newTarget, setNewTarget] = useState('');
  // What is typed when the target is "Exact %": a percentage, saved as a whole number like the other targets.
  const [exactTyped, setExactTyped] = useState('');
  const scale = user.gradingScale ?? 'us4';
  const targets = targetOptions(scale);
  const exact = newTarget === EXACT;
  const exactValue = exactTarget(exactTyped);
  // A choice made on another scale is not on this list: fall back to the first (the best) one.
  const targetChoice = exact ? EXACT : targets.some((o) => o.value === newTarget) ? newTarget : targets[0].value;

  // The same code again (capitals and extra spaces ignored) would be a second copy of the same course.
  const duplicateCode = newCode.trim() !== '' && grades.some((g) => courseKey(g.courseCode) === courseKey(newCode));

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newName.trim()) return;
    if (duplicateCode) return;
    if (exact && !exactValue) return;

    addCourseGrade({
      courseCode: newCode.trim().toUpperCase().slice(0, LIMITS.courseCode),
      courseName: newName.trim().slice(0, LIMITS.courseName),
      credits: Number(newCredits) || 3,
      targetLetter: exact ? exactValue! : targetChoice,
      color: '#4F46E5',
      assessments: [
        { id: `a-${Date.now()}-1`, name: 'Midterm exam', weight: 30, score: undefined },
        { id: `a-${Date.now()}-2`, name: 'Coursework', weight: 30, score: undefined },
        { id: `a-${Date.now()}-3`, name: 'Final exam', weight: 40, score: undefined }
      ]
    });

    setNewCode('');
    setNewName('');
    setNewTarget('');
    setExactTyped('');
    onClose();
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={addTitleId}
        className="bg-surface-light dark:bg-surface-dark w-full max-w-md rounded-xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-2xl space-y-4 animate-scale-in">
        <div className="flex items-center justify-between pb-2 border-b border-zinc-100 dark:border-zinc-800">
          <h2 id={addTitleId} className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Add a course</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -m-2 rounded-md text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm cursor-pointer"
            title="Close"
            aria-label="Close add course"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <form onSubmit={handleCreateCourse} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Course code</label>
            <input
              type="text"
              maxLength={LIMITS.courseCode}
              placeholder="e.g. CS 240"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              aria-invalid={duplicateCode || undefined}
              aria-describedby={duplicateCode ? 'add-course-duplicate' : undefined}
              className="mt-1 w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500"
              required
            />
            {duplicateCode && (
              <p id="add-course-duplicate" role="alert" className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-300">
                You already have a course with this code.
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Course name</label>
            <input
              type="text"
              maxLength={LIMITS.courseName}
              placeholder="e.g. Advanced Operating Systems"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="mt-1 w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500 dark:placeholder:text-zinc-400 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Credits</label>
              <input
                type="number"
                aria-label="Credits"
                min="1"
                max="6"
                value={newCredits}
                onChange={(e) => setNewCredits(Number(e.target.value))}
                className="mt-1 w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Target grade</label>
              <select
                aria-label="Target grade"
                value={targetChoice}
                onChange={(e) => setNewTarget(e.target.value)}
                className="mt-1 w-full px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {targets.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
                <option value={EXACT}>Exact %</option>
              </select>
            </div>
          </div>
          {exact && (
            <div>
              <label htmlFor="add-course-exact" className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Target percentage
              </label>
              <div className="mt-1 flex items-center gap-3">
                <input
                  id="add-course-exact"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max="100"
                  step="any"
                  autoFocus
                  placeholder="e.g. 72"
                  value={exactTyped}
                  onChange={(e) => setExactTyped(e.target.value)}
                  aria-describedby="add-course-exact-grade"
                  aria-invalid={(exactTyped !== '' && !exactValue) || undefined}
                  required
                  className="w-24 min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-850 text-zinc-900 dark:text-zinc-100 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <p id="add-course-exact-grade" aria-live="polite" className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  {exactValue ? `= ${targetLabel(scale, exactValue)}` : exactTyped ? 'Type 1 to 100' : ''}
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] md:min-h-0 px-3.5 py-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-white/90 shadow-2xs"
            >
              Add Course
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
