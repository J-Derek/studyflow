// Source: Public Holidays Act Cap 110 (Kenya Law, First Schedule Part I, s.4 Sunday rule) and Gazette notices for Eid. Refresh every year: re-check the Act's Schedule, the Sunday-to-Monday moves, and add the Eid dates once the Interior CS gazettes them.
export interface Holiday { date: string; name: string }

// Dates are the days actually observed: a holiday on a Sunday moves to the next day that is not a holiday (s.4).
export const KENYA_HOLIDAYS: Holiday[] = [
  { date: '2026-01-01', name: "New Year's Day" },
  { date: '2026-03-20', name: 'Eid ul-Fitr' },
  { date: '2026-04-03', name: 'Good Friday' },
  { date: '2026-04-06', name: 'Easter Monday' },
  { date: '2026-05-01', name: 'Labour Day' },
  { date: '2026-05-27', name: 'Eid ul-Adha' },
  { date: '2026-06-01', name: 'Madaraka Day' },
  { date: '2026-10-10', name: 'Mazingira Day' },
  { date: '2026-10-20', name: 'Mashujaa Day' },
  { date: '2026-12-12', name: 'Jamhuri Day' },
  { date: '2026-12-25', name: 'Christmas Day' },
  { date: '2026-12-26', name: 'Boxing Day' },
  // 2027: Eid ul-Fitr is left out until it is gazetted (date follows the moon).
  { date: '2027-01-01', name: "New Year's Day" },
  { date: '2027-03-26', name: 'Good Friday' },
  { date: '2027-03-29', name: 'Easter Monday' },
  { date: '2027-05-01', name: 'Labour Day' },
  { date: '2027-06-01', name: 'Madaraka Day' },
  { date: '2027-10-11', name: 'Mazingira Day (10 Oct is a Sunday)' },
  { date: '2027-10-20', name: 'Mashujaa Day' },
  { date: '2027-12-13', name: 'Jamhuri Day (12 Dec is a Sunday)' },
  { date: '2027-12-25', name: 'Christmas Day' },
  { date: '2027-12-27', name: 'Boxing Day (26 Dec is a Sunday)' }
];

const BY_DATE = new Map(KENYA_HOLIDAYS.map((h) => [h.date, h.name]));

/** The public holiday on a "YYYY-MM-DD" day, if any. */
export const holidayOn = (date: string): string | undefined => BY_DATE.get(date);
