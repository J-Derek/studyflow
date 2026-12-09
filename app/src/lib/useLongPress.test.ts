import { describe, expect, it } from 'vitest';
import { exceededMoveThreshold, LONG_PRESS_MOVE_PX } from './useLongPress';

describe('exceededMoveThreshold', () => {
  it('allows tiny finger jitter within threshold', () => {
    expect(exceededMoveThreshold(0, 0)).toBe(false);
    expect(exceededMoveThreshold(3, 4)).toBe(false);
    expect(exceededMoveThreshold(LONG_PRESS_MOVE_PX, 0)).toBe(false);
  });

  it('cancels long-press when scrolling past threshold', () => {
    expect(exceededMoveThreshold(0, LONG_PRESS_MOVE_PX + 1)).toBe(true);
    expect(exceededMoveThreshold(6, 6)).toBe(true);
  });
});
