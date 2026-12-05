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
