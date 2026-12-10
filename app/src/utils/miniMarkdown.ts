import { splitLinks } from './linkify';
/**
 * A very small Markdown reader for text we write ourselves (the legal pages) and, later, a student's own drafts.
 * It never produces HTML. It returns plain data (blocks and spans) that React draws as ordinary elements, so there
 * is nothing to sanitise: a "<script>" in the text is just text.
 *
 * Supported: # ## ### headings, paragraphs, "-" or "*" bullet lists, "1." numbered lists, **bold**, *italic*,
 * and [links](address) where the address is https://, http://, mailto: or starts with "/" (an address inside the app).
 */
export type Span =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; children: Span[] }
  | { kind: 'italic'; children: Span[] }
  | { kind: 'link'; href: string; children: Span[] };

export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3; spans: Span[] }
  | { kind: 'paragraph'; spans: Span[] }
  | { kind: 'list'; ordered: boolean; items: Span[][] }
  | { kind: 'checklist'; items: { checked: boolean; spans: Span[] }[] }
  | { kind: 'recall'; question: Span[]; answer: Span[] };

/** Cleans HTML non-breaking spaces and apostrophe entities left behind by rich-text pastes. */
export function cleanPastedEntities(src: string): string {
  return src
    .replace(/&(?:nbsp|#160|#xa0);/gi, ' ')
    .replace(/\u00A0/g, ' ')
    .replace(/&(?:#39|apos);/gi, "'");
}

/** Only these addresses become links. Anything else (javascript:, data:, //host) stays as plain text. */
export function safeHref(href: string): string | null {
  const h = href.trim();
  if (/^https?:\/\/[^\s]+$/i.test(h)) return h;
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(h)) return h;
  if (/^\/(?!\/)[A-Za-z0-9\-._~/?#=&%]*$/.test(h)) return h;
  return null;
}

/**
 * How a text is read. Assignment writing is plain Markdown. Notes were plain text before they had formatting, so they keep what that
 * meant: a line break stays a line break, and a pasted web address stays a link.
 */
export interface ParseOptions {
  /** A single line break inside a paragraph is kept (as "\n" in the text) instead of becoming a space. */
  keepLineBreaks?: boolean;
  /** Bare http and https addresses become links. */
  linkBareAddresses?: boolean;
}

export const NOTE_FORMAT: ParseOptions = { keepLineBreaks: true, linkBareAddresses: true };

export function parseInline(src: string, opts: ParseOptions = {}): Span[] {
  const out: Span[] = [];
  let i = 0;
  let plain = '';
  const flush = () => {
    if (plain && opts.linkBareAddresses) {
      for (const part of splitLinks(plain)) {
        const href = part.type === 'link' && part.href ? safeHref(part.href) : null;
        out.push(href ? { kind: 'link', href, children: [{ kind: 'text', text: part.value }] } : { kind: 'text', text: part.value });
      }
    } else if (plain) out.push({ kind: 'text', text: plain });
    plain = '';
  };
  while (i < src.length) {
    const rest = src.slice(i);
    let m: RegExpMatchArray | null;
    if ((m = rest.match(/^\*\*([^*]+?)\*\*/))) {
      flush();
      out.push({ kind: 'bold', children: parseInline(m[1], opts) });
      i += m[0].length;
    } else if ((m = rest.match(/^\*([^*\s][^*]*?)\*/))) {
      flush();
      out.push({ kind: 'italic', children: parseInline(m[1], opts) });
      i += m[0].length;
    } else if ((m = rest.match(/^\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/))) {
      const href = safeHref(m[2]);
      if (href) {
        flush();
        out.push({ kind: 'link', href, children: parseInline(m[1], { ...opts, linkBareAddresses: false }) });
      } else {
        plain += m[1]; // an unsafe address: keep the words, drop the link
      }
      i += m[0].length;
    } else {
      plain += src[i];
      i += 1;
    }
  }
  flush();
  return out;
}

export function parseMarkdown(src: string, opts: ParseOptions = {}): Block[] {
  const lines = cleanPastedEntities(src).replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let checklist: { checked: boolean; text: string }[] | null = null;

  const endPara = () => {
    if (para.length) blocks.push({ kind: 'paragraph', spans: parseInline(para.join(opts.keepLineBreaks ? '\n' : ' '), opts) });
    para = [];
  };
  const endList = () => {
    if (list) blocks.push({ kind: 'list', ordered: list.ordered, items: list.items.map((item) => parseInline(item, opts)) });
    list = null;
  };
  const endChecklist = () => {
    if (checklist) blocks.push({ kind: 'checklist', items: checklist.map((item) => ({ checked: item.checked, spans: parseInline(item.text, opts) })) });
    checklist = null;
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    let m: RegExpMatchArray | null;
    if (line.trim() === '') {
      endPara();
      endList();
      endChecklist();
    } else if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
      endPara();
      endList();
      endChecklist();
      blocks.push({ kind: 'heading', level: m[1].length as 1 | 2 | 3, spans: parseInline(m[2], opts) });
    } else if ((m = line.match(/^(?:>|\?:)\s+(.+?)\s*::\s*(.+)$/))) {
      endPara();
      endList();
      endChecklist();
      blocks.push({ kind: 'recall', question: parseInline(m[1], opts), answer: parseInline(m[2], opts) });
    } else if ((m = line.match(/^\s*[-*]\s+\[([ xX])\]\s*(.*)$/))) {
      endPara();
      endList();
      if (!checklist) checklist = [];
      checklist.push({ checked: m[1].toLowerCase() === 'x', text: m[2] });
    } else if ((m = line.match(/^\s*[-*]\s+(.*)$/))) {
      endPara();
      endChecklist();
      if (!list || list.ordered) {
        endList();
        list = { ordered: false, items: [] };
      }
      list.items.push(m[1]);
    } else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
      endPara();
      endChecklist();
      if (!list || !list.ordered) {
        endList();
        list = { ordered: true, items: [] };
      }
      list.items.push(m[1]);
    } else if (list && /^\s+\S/.test(raw)) {
      list.items[list.items.length - 1] += ' ' + line.trim(); // a wrapped list line
    } else {
      endList();
      endChecklist();
      para.push(line.trim());
    }
  }
  endPara();
  endList();
  endChecklist();
  return blocks;
}

/** Toggles the Nth checklist item (`- [ ]` <-> `- [x]`) in raw Markdown, preserving line endings. */
export function toggleChecklistItem(src: string, index: number): string {
  const parts = src.split(/(\r?\n)/);
  let seen = 0;
  for (let i = 0; i < parts.length; i += 2) {
    const m = parts[i]!.match(/^(\s*[-*]\s+\[)([ xX])(\]\s*.*)$/);
    if (!m) continue;
    if (seen === index) {
      parts[i] = `${m[1]}${m[2] === ' ' ? 'x' : ' '}${m[3]}`;
      return parts.join('');
    }
    seen += 1;
  }
  return src;
}

/** The words of a span list without any marks. */
export function spansText(spans: Span[]): string {
  return spans.map((s) => (s.kind === 'text' ? s.text : spansText(s.children))).join('');
}

export interface HeadingEntry {
  id: string;
  level: 1 | 2 | 3;
  text: string;
}

/** Extracts headings with deterministic anchor IDs for a note's table of contents. */
export function extractHeadings(src: string, opts: ParseOptions = {}): HeadingEntry[] {
  const out: HeadingEntry[] = [];
  for (const b of parseMarkdown(src, opts)) {
    if (b.kind !== 'heading') continue;
    const text = spansText(b.spans).trim();
    if (!text) continue;
    out.push({ id: `note-h-${out.length}`, level: b.level, text });
  }
  return out;
}

/** The words of a Markdown text without the marks, one block (or list item) per line: for short previews in lists. */
export function plainText(src: string, opts: ParseOptions = {}): string {
  return parseMarkdown(src, opts)
    .flatMap((b) => {
      if (b.kind === 'list') return b.items.map(spansText);
      if (b.kind === 'checklist') return b.items.map((item) => spansText(item.spans));
      if (b.kind === 'recall') return [`${spansText(b.question)} — ${spansText(b.answer)}`];
      return [spansText(b.spans)];
    })
    .join('\n');
}
