import { describe, expect, it } from 'vitest';
import { readStatsOpen, saveStatsOpen, TODAY_STATS_KEY } from './todayStats';

const memory = () => {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe('the Today stats choice', () => {
  it('is collapsed until chosen, then remembered both ways', () => {
    const s = memory();
    expect(readStatsOpen(s)).toBe(false);
    saveStatsOpen(true, s);
    expect(s.data.get(TODAY_STATS_KEY)).toBe('1');
    expect(readStatsOpen(s)).toBe(true);
    saveStatsOpen(false, s);
    expect(readStatsOpen(s)).toBe(false);
  });
  it('never throws when storage is blocked', () => {
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    expect(readStatsOpen(bad)).toBe(false);
    expect(() => saveStatsOpen(true, bad)).not.toThrow();
  });
});
