import { describe, expect, it } from 'vitest';
import { KENYA_HOLIDAYS, holidayOn } from './kenyaHolidays';

describe('kenyaHolidays', () => {
  it('finds a holiday by date and nothing on an ordinary day', () => {
    expect(holidayOn('2026-06-01')).toBe('Madaraka Day');
    expect(holidayOn('2026-06-02')).toBeUndefined();
  });
  it('moves a Sunday holiday to the Monday (Act s.4) and never lists a Sunday', () => {
    expect(holidayOn('2027-10-10')).toBeUndefined();
    expect(holidayOn('2027-10-11')).toMatch(/^Mazingira Day/);
    expect(holidayOn('2027-12-27')).toMatch(/^Boxing Day/);
    for (const h of KENYA_HOLIDAYS) expect(new Date(`${h.date}T00:00:00Z`).getUTCDay(), h.date).not.toBe(0);
  });
});
