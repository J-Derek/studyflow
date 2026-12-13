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

  it('decodes pasted &nbsp; and &#39; entities cleanly and heals already-saved &nbsp; text', () => {
    const pastedHtml = '<p>SOFTWARE&nbsp;ENGINEER&nbsp;&bull;&nbsp;FLUTTER&#39;S&nbsp;BEST</p>';
    expect(htmlToMarkdown(pastedHtml)).toBe("SOFTWARE ENGINEER • FLUTTER'S BEST");

    const corruptedSaved = 'DERRICK&nbsp;&nbsp;MACHARIA &apos;26';
    const healedHtml = markdownToHtml(corruptedSaved, NOTE_FORMAT);
    expect(healedHtml).not.toContain('&amp;nbsp;');
    expect(htmlToMarkdown(healedHtml)).toBe("DERRICK  MACHARIA '26");
  });

  it('round-trips collapsible recall Q&A toggles cleanly', () => {
    const md = '> What is Fitts Law? :: Target time depends on distance and size.';
    const html = markdownToHtml(md, NOTE_FORMAT);
    expect(htmlToMarkdown(html)).toBe(md);
  });
});
