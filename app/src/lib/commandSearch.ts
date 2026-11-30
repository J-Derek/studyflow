/** Most results shown per group in the search palette, so one long group does not bury the others. */
export const RESULTS_PER_GROUP = 6;

/** Keeps items whose text contains the query (case-insensitive), at most `cap` per category, in the order given. */
export function filterCommands<T extends { category: string; text: string }>(items: T[], query: string, cap = RESULTS_PER_GROUP): T[] {
  const q = query.trim().toLowerCase();
  const shown = new Map<string, number>();
  return items.filter((item) => {
    if (q && !item.text.toLowerCase().includes(q)) return false;
    const n = shown.get(item.category) ?? 0;
    if (n >= cap) return false;
    shown.set(item.category, n + 1);
    return true;
  });
}
