/** A short plain-text look at a task's or note's text for its card: formatting marks, link targets, and pasted entities dropped, at most 200 characters. */
export function notesPreview(body: string): string {
  return body
    .replace(/&(?:nbsp|#160|#xa0);/gi, ' ')
    .replace(/\u00A0/g, ' ')
    .replace(/&(?:#39|apos);/gi, "'")
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+\[[ xX]\]\s*/gm, '')
    .replace(/^\s*(?:>\s*|\?:\s*)/gm, '')
    .replace(/^\s*(?:[-*]|\d+[.)])\s+/gm, '')
    .replace(/\*\*|__|\*|_/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
    .slice(0, 200);
}
