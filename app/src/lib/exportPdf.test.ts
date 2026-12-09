import { describe, expect, it } from 'vitest';
import { buildPdf } from './exportPdf';

describe('buildPdf', () => {
  it('builds a real PDF document with title, body text, and checklist markers', async () => {
    const blob = buildPdf('Exam tips', '# Revise\nPast papers are **useful**.\n- [ ] open task\n- [x] done task', {
      keepLineBreaks: true,
      linkBareAddresses: true
    });
    expect(blob.type).toBe('application/pdf');
    const text = await blob.text();
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('Exam tips');
    expect(text).toContain('Revise');
    expect(text).toContain('Past papers are useful.');
    expect(text).toContain('[ ] open task');
    expect(text).toContain('[x] done task');
    expect(text).toContain('%%EOF');
  });

  it('paginates cleanly when content exceeds a single page', async () => {
    const longBody = Array.from({ length: 80 }, (_, i) => `Paragraph line ${i + 1} with enough words to advance down the page.`).join('\n\n');
    const blob = buildPdf('Long note', longBody);
    const text = await blob.text();
    expect(text).toMatch(/\/Count [2-9]\d*/);
  });
});
