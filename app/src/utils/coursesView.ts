export const COURSES_VIEW_KEY = 'studyflow_courses_view';

export type CoursesView = 'list' | 'grid';
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function browserStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null; // storage blocked (private window, site data blocked)
  }
}

/**
 * List or Grid on Courses is a choice about this device, like the Notes and calendar views, and is left alone when someone signs out.
 * Null when nothing was chosen yet (the page then picks List on a phone, Grid on a wider screen). Reading or writing never throws.
 */
export function readCoursesView(storage: StorageLike | null = browserStorage()): CoursesView | null {
  try {
    const v = storage?.getItem(COURSES_VIEW_KEY);
    return v === 'list' || v === 'grid' ? v : null;
  } catch {
    return null;
  }
}

export function saveCoursesView(view: CoursesView, storage: StorageLike | null = browserStorage()): void {
  try {
    storage?.setItem(COURSES_VIEW_KEY, view);
  } catch {
    /* storage unavailable or full: nothing else to do */
  }
}

export type CourseSectionKey = 'classes' | 'deadlines' | 'notes' | 'files' | 'links' | 'grades';

export interface CourseSectionInput {
  hasClassesToday: boolean;
  pendingCount: number;
  notesCount: number;
  filesVisible: boolean;
  filesHasItems?: boolean;
  linksCount?: number;
  hasGrades: boolean;
  classesCount: number;
}

/**
 * Orders and defaults Course detail sections by what needs attention right now:
 * today's classes first if any, then due deadlines; if nothing urgent is waiting, Notes rises first;
 * empty/unused sections start collapsed.
 */
export function courseSectionPlan(input: CourseSectionInput): {
  order: CourseSectionKey[];
  open: Record<CourseSectionKey, boolean>;
} {
  const order: CourseSectionKey[] = [];
  if (input.hasClassesToday) order.push('classes');
  if (input.pendingCount > 0) {
    order.push('deadlines', 'notes');
  } else {
    order.push('notes', 'deadlines');
  }
  if (input.filesVisible) order.push('files');
  order.push('links');
  order.push('grades');
  if (!input.hasClassesToday) order.push('classes');

  return {
    order,
    open: {
      classes: input.classesCount > 0,
      deadlines: input.pendingCount > 0,
      notes: input.notesCount > 0,
      files: input.filesHasItems ?? input.filesVisible,
      links: (input.linksCount ?? 0) > 0,
      grades: false
    }
  };
}
