export type Priority = 'low' | 'medium' | 'high';
/** What the student calls a stretch of study. */
export type PeriodLabel = 'semester' | 'term' | 'trimester';

/** A past semester/term that was archived. Its items carry `archivedPeriod` = this id. */
export interface Period {
  id: string;
  name: string;
  label: PeriodLabel;
  archivedAt: string; // ISO
  counts: { assignments: number; sessions: number; grades: number; notes: number };
}

export type AssignmentStatus = 'pending' | 'in_progress' | 'completed';
/** What sort of deadline an item is. Missing means an ordinary assignment. */
export type AssignmentKind = 'assignment' | 'exam' | 'test' | 'reading' | 'project';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

/** A deadline that comes back every week. When it is done (or its date passes) the next one is created and this stops repeating. */
export interface Repeat {
  every: 'week';
  /** Last due date a new one may have, "YYYY-MM-DD". Missing means no end. */
  until?: string;
}

export interface Assignment {
  id: string;
  title: string;
  course: string;
  dueDate: string; // ISO date string YYYY-MM-DD
  dueTime?: string; // HH:mm
  priority: Priority;
  status: AssignmentStatus;
  /** Missing means 'assignment'. */
  kind?: AssignmentKind;
  /** Set when this belongs to a past semester/term (its period id). Missing means current. */
  archivedPeriod?: string;
  progress: number; // 0 - 100
  notes?: string;
  subtasks?: Subtask[];
  /** Set on the newest item of a repeating series. Cleared when it creates the next one. */
  repeat?: Repeat;
  /** The id of the first item of the series this one came from. */
  repeatOf?: string;
  createdAt: string;
  completedAt?: string;
  /** Demo content added via the Help menu. Excluded from GPA, backups, .ics and the checklist. */
  sample?: boolean;
}

export interface StudySession {
  id: string;
  title: string;
  course: string;
  dayOfWeek: number; // 0 = Sun, 1 = Mon, ..., 6 = Sat
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  type: 'lecture' | 'lab' | 'study' | 'review' | 'exam';
  /**
   * "YYYY-MM-DD" for a block that happens once (an exam or a review): it shows only on that date, and dayOfWeek is that date's weekday.
   * Missing means the block repeats every week on dayOfWeek (inside the semester dates, when the student has set them). Exams and reviews
   * saved before this existed have no date and stay weekly until edited.
   */
  date?: string;
  /** Physical room/venue or online meeting; omitted behaves as 'physical'. */
  mode?: 'physical' | 'online';
  /** Room/venue name when physical, or meeting link/platform when online. */
  location?: string;
  /** Set when this belongs to a past semester/term (its period id). Missing means current. */
  archivedPeriod?: string;
  color?: string;
  sample?: boolean;
}

export interface Assessment {
  id: string;
  name: string;
  weight: number; // percentage (e.g. 25 = 25%)
  score?: number; // percentage 0-100 or null/undefined if upcoming
}

/** A student's own note, optionally filed under a course. Plain text. */
export interface Note {
  id: string;
  title: string;
  body: string;
  /** Free text such as "CS 301"; empty when the note is not filed under a course. */
  course: string;
  pinned: boolean;
  createdAt: string; // ISO
  editedAt: string; // ISO
  /** Set when this belongs to a past semester/term (its period id). Missing means current. */
  archivedPeriod?: string;
  /** Set while the note is shared by link: the id in /s/<id> (see services/sharedNotes). */
  shareId?: string;
}

/** What a student has written for one assignment (the writing space). `id` is the assignment's id; the text is Markdown. */
export interface Draft {
  id: string;
  body: string;
  editedAt: string; // ISO
}

export interface CourseGrade {
  id: string;
  courseCode: string;
  courseName: string;
  credits: number;
  targetLetter: string; // e.g. 'A', 'A-', 'B+'
  color: string;
  assessments: Assessment[];
  sample?: boolean;
  /** Set when this belongs to a past semester/term (its period id). Missing means current. */
  archivedPeriod?: string;
}

export type TimerMode = 'focus' | 'shortBreak' | 'longBreak';

export interface TimerSettings {
  focusDuration: number; // in seconds (e.g. 25 * 60)
  shortBreakDuration: number; // in seconds (e.g. 5 * 60)
  longBreakDuration: number; // in seconds (e.g. 15 * 60)
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
}

export type GradingScale = 'us4' | 'pct' | 'uk' | 'ke';

export interface UserPreferences {
  name: string;
  university: string;
  program: string;
  semester: string;
  /** The word the student uses: semester, term or trimester. Missing means semester. */
  periodLabel?: PeriodLabel;
  /** How grades are shown: letters and GPA (the default), percentages, UK classes or Kenyan classes. Missing means 'us4'. */
  gradingScale?: GradingScale;
  avatarUrl?: string;
  /** Term dates and zone used by the .ics export. Stored on this device only. */
  semesterStart?: string;
  semesterEnd?: string;
  timeZone?: string;
}

export type SoundscapeType = 'off' | 'rain' | 'waves' | 'pad' | 'keys' | 'brown' | 'breeze' | 'chimes';
