import { afterEach, describe, expect, it, vi } from 'vitest';
import { GCAL_PROMPT_KEY, KEY_SEEN_KEY, hintDone, markHintDone } from './calendarHints';

const memory = (): Storage => {
  const data = new Map<string, string>();
  return {
    get length(): number {
      return data.size;
    },
    clear: () => void data.clear(),
    getItem: (k: string): string | null => data.get(k) ?? null,
    key: (n: number): string | null => {
      let i = 0;
      for (const k of data.keys()) {
        if (i === n) return k;
        i += 1;
      }
      return null;
    },
    removeItem: (k: string): void => void data.delete(k),
    setItem: (k: string, v: string): void => void data.set(k, v)
  };
};

describe('calendar hints', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('hintDone is false when nothing is stored', () => {
    vi.stubGlobal('localStorage', memory());
    expect(hintDone(KEY_SEEN_KEY)).toBe(false);
    expect(hintDone(GCAL_PROMPT_KEY)).toBe(false);
  });

  it('hintDone is true after markHintDone for the same key', () => {
    vi.stubGlobal('localStorage', memory());
    markHintDone(KEY_SEEN_KEY);
    expect(hintDone(KEY_SEEN_KEY)).toBe(true);
  });

  it('marking one key does not mark the other', () => {
    vi.stubGlobal('localStorage', memory());
    markHintDone(KEY_SEEN_KEY);
    expect(hintDone(KEY_SEEN_KEY)).toBe(true);
    expect(hintDone(GCAL_PROMPT_KEY)).toBe(false);
  });

  it('hintDone returns false instead of throwing when getItem throws', () => {
    const failing: Storage = { ...memory(), getItem: () => { throw new Error('blocked'); } };
    vi.stubGlobal('localStorage', failing);
    expect(hintDone(KEY_SEEN_KEY)).toBe(false);
  });

  it('markHintDone does not throw when setItem throws', () => {
    const failing: Storage = { ...memory(), setItem: () => { throw new Error('blocked'); } };
    vi.stubGlobal('localStorage', failing);
    expect(() => markHintDone(KEY_SEEN_KEY)).not.toThrow();
  });
});
