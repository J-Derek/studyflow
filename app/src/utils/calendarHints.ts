/** Two one-time hints on the Timetable. Each is a per-device flag: set once the student has dealt with it, never cleared. */
export const KEY_SEEN_KEY = 'studyflow_key_seen';
export const GCAL_PROMPT_KEY = 'studyflow_gcal_prompt_done';

export function hintDone(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false; // storage blocked: the hint simply shows again next visit
  }
}

export function markHintDone(key: string): void {
  try {
    localStorage.setItem(key, '1');
  } catch {
    /* storage unavailable or full */
  }
}
