export const CALENDAR_VIEW_KEY = 'studyflow_calendar_view';

export type CalendarView = 'agenda' | 'week' | 'month';
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function browserStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null; // storage blocked (private window, site data blocked)
  }
}

/**
 * The Timetable view is a choice about this device (a phone may suit Agenda, a laptop Week), so it is kept in its own
 * entry, like the theme, and is left alone when someone signs out. Until a choice is made, a phone opens on Agenda.
 * Reading or writing never throws: with storage blocked or full the choice simply lasts until the page is closed.
 */
export function readCalendarView(storage: StorageLike | null = browserStorage(), phone = false): CalendarView {
  const fallback: CalendarView = phone ? 'agenda' : 'week';
  try {
    const saved = storage?.getItem(CALENDAR_VIEW_KEY);
    return saved === 'agenda' || saved === 'week' || saved === 'month' ? saved : fallback;
  } catch {
    return fallback;
  }
}

export function saveCalendarView(view: CalendarView, storage: StorageLike | null = browserStorage()): void {
  try {
    storage?.setItem(CALENDAR_VIEW_KEY, view);
  } catch {
    /* storage unavailable or full: nothing else to do */
  }
}
