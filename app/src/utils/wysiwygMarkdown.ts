import { parseMarkdown, safeHref, type ParseOptions, type Span } from './miniMarkdown';

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const unescapeHtml = (s: string): string =>
  s
    .replace(/&(?:nbsp|#160|#xa0);/gi, ' ')
    .replace(/\u00A0/g, ' ')
    .replace(/&(?:#39|apos);/gi, "'")
    .replace(/&(?:bull|#8226);/gi, '\u2022')
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');

function spansToHtml(spans: Span[], preserveBreaks: boolean): string {
  return spans
    .map((s) => {
      if (s.kind === 'text') {
        const esc = escapeHtml(s.text);
        return preserveBreaks ? esc.replace(/\r?\n/g, '<br>') : esc;
      }
      if (s.kind === 'bold') return `<strong>${spansToHtml(s.children, preserveBreaks)}</strong>`;
      if (s.kind === 'italic') return `<em>${spansToHtml(s.children, preserveBreaks)}</em>`;
      const href = safeHref(s.href);
      if (!href) return spansToHtml(s.children, preserveBreaks);
      return `<a href="${escapeHtml(href)}">${spansToHtml(s.children, preserveBreaks)}</a>`;
    })
    .join('');
}

/** Converts our miniMarkdown subset into safe Tiptap HTML (never treats raw user text as HTML). */
export function markdownToHtml(src: string, opts: ParseOptions = {}): string {
  if (!src.trim()) return '';
  const blocks = parseMarkdown(src, opts);
  const preserveBreaks = !!opts.keepLineBreaks;
  return blocks
    .map((b) => {
      if (b.kind === 'heading') return `<h${b.level}>${spansToHtml(b.spans, false)}</h${b.level}>`;
      if (b.kind === 'paragraph') return `<p>${spansToHtml(b.spans, preserveBreaks)}</p>`;
      if (b.kind === 'recall') return `<p>&gt; ${spansToHtml(b.question, false)} :: ${spansToHtml(b.answer, false)}</p>`;
      if (b.kind === 'list') {
        const tag = b.ordered ? 'ol' : 'ul';
        return `<${tag}>${b.items.map((item) => `<li><p>${spansToHtml(item, false)}</p></li>`).join('')}</${tag}>`;
      }
      return `<ul data-type="taskList">${b.items
        .map(
          (item) =>
            `<li data-type="taskItem" data-checked="${item.checked ? 'true' : 'false'}"><label><input type="checkbox"${item.checked ? ' checked="checked"' : ''}><span></span></label><div><p>${spansToHtml(item.spans, false)}</p></div></li>`
        )
        .join('')}</ul>`;
    })
    .join('');
}

interface HtmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: Array<HtmlNode | string>;
}

const VOID_TAGS = new Set(['br', 'hr', 'img', 'input']);

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z0-9_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    attrs[m[1]!.toLowerCase()] = unescapeHtml(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

function parseHtmlTree(html: string): Array<HtmlNode | string> {
  const root: HtmlNode = { tag: 'root', attrs: {}, children: [] };
  const stack: HtmlNode[] = [root];
  const re = /<\/?([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const parent = stack[stack.length - 1]!;
    if (m[3] !== undefined) {
      parent.children.push(unescapeHtml(m[3]));
      continue;
    }
    const tag = m[1]!.toLowerCase();
    const isClose = m[0].startsWith('</');
    if (isClose) {
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i]!.tag === tag) {
          stack.length = i;
          break;
        }
      }
    } else {
      const node: HtmlNode = { tag, attrs: parseAttrs(m[2] ?? ''), children: [] };
      parent.children.push(node);
      if (!VOID_TAGS.has(tag) && !m[2]?.trim().endsWith('/')) stack.push(node);
    }
  }
  return root.children;
}

function serializeInline(nodes: Array<HtmlNode | string>): string {
  return nodes
    .map((n) => {
      if (typeof n === 'string') return n;
      if (n.tag === 'br') return '\n';
      if (n.tag === 'label' || n.tag === 'input') return '';
      const inner = serializeInline(n.children);
      if (n.tag === 'strong' || n.tag === 'b') return inner ? `**${inner}**` : '';
      if (n.tag === 'em' || n.tag === 'i') return inner ? `*${inner}*` : '';
      if (n.tag === 'a') {
        const href = safeHref(n.attrs.href ?? '');
        if (!href) return inner;
        return inner && inner !== href ? `[${inner}](${href})` : href;
      }
      return inner;
    })
    .join('');
}

function serializeBlockChildren(nodes: Array<HtmlNode | string>): string {
  const parts: string[] = [];
  for (const n of nodes) {
    if (typeof n === 'string') {
      if (n.trim()) parts.push(n.trim());
    } else if (n.tag === 'p') {
      parts.push(serializeInline(n.children));
    } else if (n.tag === 'div') {
      parts.push(serializeBlockChildren(n.children));
    } else if (n.tag !== 'label' && n.tag !== 'input') {
      parts.push(serializeInline([n]));
    }
  }
  return parts.join('\n').trim();
}

/** Converts Tiptap editor HTML back into our miniMarkdown subset for storage, Word/PDF export, and sharing. */
export function htmlToMarkdown(html: string): string {
  const nodes = parseHtmlTree(html);
  const blocks: string[] = [];

  for (const n of nodes) {
    if (typeof n === 'string') {
      if (n.trim()) blocks.push(n.trim());
      continue;
    }
    if (n.tag === 'h1' || n.tag === 'h2' || n.tag === 'h3') {
      const lvl = Number(n.tag[1]);
      const text = serializeInline(n.children).replace(/\n+/g, ' ').trim();
      if (text) blocks.push(`${'#'.repeat(lvl)} ${text}`);
    } else if (n.tag === 'p') {
      const text = serializeInline(n.children).replace(/\s+$/, '');
      if (text) blocks.push(text);
    } else if (n.tag === 'ul' || n.tag === 'ol') {
      const isTask = n.attrs['data-type']?.toLowerCase() === 'tasklist';
      const lines: string[] = [];
      let idx = 1;
      for (const child of n.children) {
        if (typeof child === 'string' || child.tag !== 'li') continue;
        const text = serializeBlockChildren(child.children);
        if (isTask || child.attrs['data-type']?.toLowerCase() === 'taskitem' || child.attrs['data-checked'] !== undefined) {
          const checked = child.attrs['data-checked'] === 'true';
          lines.push(`- [${checked ? 'x' : ' '}] ${text}`);
        } else if (n.tag === 'ol') {
          lines.push(`${idx}. ${text}`);
          idx += 1;
        } else {
          lines.push(`- ${text}`);
        }
      }
      if (lines.length > 0) blocks.push(lines.join('\n'));
    }
  }

  return blocks.join('\n\n');
}
