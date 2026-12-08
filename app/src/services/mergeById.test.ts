import { describe, expect, it } from 'vitest';
import { createRecentWrites, mergeById } from './mergeById';

type T = { id: string; v: number };
const r = (id: string, v: number, pendingWrite = false) => ({ item: { id, v }, pendingWrite });

describe('mergeById', () => {
  it('keeps the on-screen version of an item with a pending write from this device (the stale echo case)', () => {
    expect(mergeById<T>([r('a', 1, true)], [{ id: 'a', v: 2 }])).toEqual([{ id: 'a', v: 2 }]);
  });

  it('takes the snapshot version when nothing is pending (a change from another device)', () => {
    expect(mergeById<T>([r('a', 5)], [{ id: 'a', v: 2 }])).toEqual([{ id: 'a', v: 5 }]);
  });

  it('drops items that are no longer in the snapshot and adds new ones', () => {
    expect(mergeById<T>([r('b', 1), r('c', 3)], [{ id: 'a', v: 9 }, { id: 'b', v: 1 }])).toEqual([{ id: 'b', v: 1 }, { id: 'c', v: 3 }]);
  });

  it('uses the snapshot version when the pending item is not on screen yet', () => {
    expect(mergeById<T>([r('z', 7, true)], [])).toEqual([{ id: 'z', v: 7 }]);
  });

  it('keeps the on-screen version of an item this device wrote a moment ago, even if the snapshot says nothing is pending', () => {
    expect(mergeById<T>([r('a', 1)], [{ id: 'a', v: 2 }], (id) => id === 'a')).toEqual([{ id: 'a', v: 2 }]);
    expect(mergeById<T>([r('a', 1)], [{ id: 'a', v: 2 }], () => false)).toEqual([{ id: 'a', v: 1 }]);
  });

  it('a batch: the snapshot between two deletes does not bring the second back, and one between two restores does not drop the second', () => {
    const justNow = (ids: string[]) => (id: string) => ids.includes(id);
    // deleted b and c; the snapshot still shows c
    expect(mergeById<T>([r('a', 1), r('c', 3)], [{ id: 'a', v: 1 }], () => false, justNow(['b', 'c']))).toEqual([{ id: 'a', v: 1 }]);
    // restored b and c; the snapshot shows only b so far
    expect(mergeById<T>([r('a', 1), r('b', 2, true)], [{ id: 'c', v: 3 }, { id: 'b', v: 2 }, { id: 'a', v: 1 }], justNow(['b', 'c']))).toEqual([
      { id: 'a', v: 1 },
      { id: 'b', v: 2 },
      { id: 'c', v: 3 }
    ]);
    // deleted then put back by Undo a moment later: it stays
    expect(mergeById<T>([r('b', 2, true)], [{ id: 'b', v: 2 }], justNow(['b']), justNow(['b']))).toEqual([{ id: 'b', v: 2 }]);
    // without the marks, a missing item is gone and a listed one comes back (another device's changes)
    expect(mergeById<T>([r('c', 3)], [{ id: 'b', v: 2 }])).toEqual([{ id: 'c', v: 3 }]);
  });

  it('an item archived here a moment ago is not brought back by an older snapshot, nor kept by the next one', () => {
    const justNow = (ids: string[]) => (id: string) => ids.includes(id);
    // the course was just moved to Past semesters: the list on screen no longer has it, but a snapshot from before the archive does
    expect(mergeById<T>([r('g', 1), r('h', 2)], [{ id: 'h', v: 2 }], justNow(['g']))).toEqual([{ id: 'h', v: 2 }]);
    // and the snapshot after it (without the course) leaves it gone
    expect(mergeById<T>([r('h', 2)], [{ id: 'h', v: 2 }], justNow(['g']))).toEqual([{ id: 'h', v: 2 }]);
  });

  it('remembers a write only for its short window', () => {
    let t = 1000;
    const recent = createRecentWrites(750, () => t);
    recent.note('a');
    expect(recent.wroteJustNow('a')).toBe(true);
    expect(recent.wroteJustNow('b')).toBe(false);
    t += 751;
    expect(recent.wroteJustNow('a')).toBe(false);
  });

  it('two quick ticks: the second tick survives the echo of the first write', () => {
    expect(mergeById([r('a', 1, true)], [{ id: 'a', v: 2 }])[0]!.v).toBe(2);
  });
});
