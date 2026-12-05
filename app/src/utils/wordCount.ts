/** Words in a text, as the writing space and the note editor count them. */
export const wordCountOf = (text: string) => (text.trim() === '' ? 0 : text.trim().split(/\s+/).length);
