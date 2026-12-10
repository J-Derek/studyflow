import { courseKey } from './courses';

export const FOCUS_BY_COURSE_KEY = 'studyflow_focus_by_course';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function browserStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function readFocusByCourse(storage: StorageLike | null = browserStorage()): Record<string, number> {
  try {
    const raw = storage?.getItem(FOCUS_BY_COURSE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = Math.round(v);
    }
    return out;
  } catch {
    return {};
  }
}

export function recordCourseFocus(course: string, minutes: number, storage: StorageLike | null = browserStorage()): Record<string, number> {
  const key = courseKey(course);
  const map = readFocusByCourse(storage);
  if (!key || key === 'general' || !(minutes > 0)) return map;
  map[key] = (map[key] ?? 0) + Math.round(minutes);
  try {
    storage?.setItem(FOCUS_BY_COURSE_KEY, JSON.stringify(map));
  } catch {
    /* ignore storage blocks */
  }
  return map;
}

export function courseFocusMinutes(courseCode: string, courseName = '', storage: StorageLike | null = browserStorage()): number {
  const map = readFocusByCourse(storage);
  const codeKey = courseKey(courseCode);
  const nameKey = courseKey(courseName);
  let total = codeKey ? map[codeKey] ?? 0 : 0;
  if (nameKey && nameKey !== codeKey) total += map[nameKey] ?? 0;
  return total;
}

export function formatFocusMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}
