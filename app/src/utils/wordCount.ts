/** Words in a text, as the writing space and the note editor count them. */
export const wordCountOf = (text: string) => (text.trim() === '' ? 0 : text.trim().split(/\s+/).length);

/** Calm reading time estimate in whole minutes (~200 wpm, minimum 1 min when non-empty). */
export const readTimeMinutes = (text: string): number => {
  const words = wordCountOf(text);
  return words === 0 ? 0 : Math.max(1, Math.round(words / 200));
};
