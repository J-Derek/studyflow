import { describe, expect, it } from 'vitest';
import { NOTE_FORMAT } from './miniMarkdown';
import { htmlToMarkdown, markdownToHtml } from './wysiwygMarkdown';

describe('wysiwygMarkdown round-trip & safety', () => {
  it('converts headings, bold, italic, links, lists, and checklists to Tiptap HTML and back', () => {
    const md = [
      '## **Offer** and acceptance',
      'Plain *italic* and https://example.com/w3',
      '- bullet one\n- bullet two',
      '1. first\n2. second',
      '- [ ] open item\n- [x] done item'
    ].join('\n\n');

    const html = markdownToHtml(md, NOTE_FORMAT);
    expect(html).toContain('<h2><strong>Offer</strong> and acceptance</h2>');
    expect(html).toContain('data-type="taskList"');
    expect(html).toContain('data-checked="true"');
    expect(htmlToMarkdown(html)).toBe(md);
  });

  it('escapes raw HTML/script strings so user text is never treated as HTML', () => {
    const evil = '<img src=x onerror="window.__pwned=1"> and <script>alert(1)</script>';
    const html = markdownToHtml(evil);
    expect(html).toContain('&lt;img src=x');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(htmlToMarkdown(html)).toBe(evil);
  });

  it('preserves line breaks in notes mode', () => {
    const html = markdownToHtml('first line\nsecond line', NOTE_FORMAT);
    expect(html).toBe('<p>first line<br>second line</p>');
    expect(htmlToMarkdown(html)).toBe('first line\nsecond line');
  });
});
