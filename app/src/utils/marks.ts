/** Marks out of an assessment's weight, and the stored percentage they stand for. Storage stays a percentage. */
export function marksToPercent(marks: number, weight: number): number {
  return weight > 0 ? (marks / weight) * 100 : 0;
}

export function percentToMarks(percent: number, weight: number): number {
  return (percent * weight) / 100;
}

/** At most two decimals, so a score reads back as the student typed it. */
export function formatMarks(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** A percentage for a quiet "= 80%" beside a score, at most one decimal. */
export function formatPercent(n: number): string {
  return String(Math.round(n * 10) / 10);
}
