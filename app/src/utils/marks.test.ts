import { describe, expect, it } from 'vitest';
import { formatMarks, formatPercent, marksToPercent, percentToMarks } from './marks';

describe('marks out of the weight', () => {
  it('stores marks as a percentage without rounding', () => {
    expect(marksToPercent(20, 30)).toBeCloseTo(66.6667, 3);
    expect(marksToPercent(7, 15)).toBeCloseTo(46.6667, 3);
    expect(marksToPercent(0, 30)).toBe(0);
    expect(marksToPercent(30, 30)).toBe(100);
  });

  it('reads a saved score back as the marks that were typed', () => {
    const cases: Array<[number, number]> = [[20, 30], [7, 15], [0, 30], [30, 30], [5.5, 12.5], [12.25, 40]];
    for (const [marks, weight] of cases) {
      const back = percentToMarks(marksToPercent(marks, weight), weight);
      expect(formatMarks(back), `${marks} of ${weight}`).toBe(formatMarks(marks));
    }
  });

  it('shows at most two decimals and one decimal for the percentage', () => {
    expect(formatMarks(19.999999)).toBe('20');
    expect(formatMarks(2.5)).toBe('2.5');
    expect(formatPercent(66.6667)).toBe('66.7');
    expect(formatPercent(80)).toBe('80');
  });

  it('gives 0% rather than dividing by a zero weight', () => {
    expect(marksToPercent(5, 0)).toBe(0);
  });
});
