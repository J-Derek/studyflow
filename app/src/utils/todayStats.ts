export const TODAY_STATS_KEY = 'studyflow_today_stats_open';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function browserStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** Whether the four stats on Today are shown. A choice about this device, kept like the Timetable's Week or Month; collapsed until chosen. */
export function readStatsOpen(storage: StorageLike | null = browserStorage()): boolean {
  try {
    return storage?.getItem(TODAY_STATS_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveStatsOpen(open: boolean, storage: StorageLike | null = browserStorage()): void {
  try {
    storage?.setItem(TODAY_STATS_KEY, open ? '1' : '0');
  } catch {
    /* storage unavailable or full: the choice lasts until the page closes */
  }
}
