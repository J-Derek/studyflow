import { describe, expect, it } from 'vitest';
import { isComplete, toSession } from './kaiDraft';

const row = { title: ' HCI ', course: 'ACS 441', day: 1, start: '08:00', end: '10:00', location: '' };

describe('Kai draft rows', () => {
  it('can only be added once day and a sensible time are filled in', () => {
    expect(isComplete(row)).toBe(true);
    expect(isComplete({ ...row, day: null })).toBe(false);
    expect(isComplete({ ...row, end: '' })).toBe(false);
    expect(isComplete({ ...row, end: '07:00' })).toBe(false);
  });
  it('becomes a weekly lecture block', () => {
    expect(toSession(row)).toEqual({ title: 'HCI', course: 'ACS 441', dayOfWeek: 1, startTime: '08:00', endTime: '10:00', type: 'lecture' });
  });
});
