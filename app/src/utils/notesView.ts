export const NOTES_VIEW_KEY = 'studyflow_notes_view';

export type NotesView = 'grid' | 'list';
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function browserStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null; // storage blocked (private window, site data blocked)
  }
}

/**
 * Grid or List on Notes is a choice about this device, like the theme and calendar view,
 * and is left alone when someone signs out. Reading or writing never throws.
 */
export function readNotesView(storage: StorageLike | null = browserStorage()): NotesView {
  try {
    return storage?.getItem(NOTES_VIEW_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

export function saveNotesView(view: NotesView, storage: StorageLike | null = browserStorage()): void {
  try {
    storage?.setItem(NOTES_VIEW_KEY, view);
  } catch {
    /* storage unavailable or full: nothing else to do */
  }
}
