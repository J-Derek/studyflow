import { describe, expect, it } from 'vitest';
import { notesPreview } from './notesPreview';

describe('notesPreview', () => {
  it('strips &nbsp; entities, markdown link targets, checklist boxes, and recall markers', () => {
    const raw =
      '## Heading\nDERRICK&nbsp;&nbsp;MACHARIA [derrick@gmail.com](mailto:derrick@gmail.com)&nbsp;| [site](https://example.com)\n- [x] Done step\n> What is HCI? :: Human-Computer Interaction';
    const preview = notesPreview(raw);
    expect(preview).not.toContain('&nbsp;');
    expect(preview).not.toContain('mailto:');
    expect(preview).not.toContain('[x]');
    expect(preview).toContain('DERRICK MACHARIA derrick@gmail.com | site');
    expect(preview).toContain('What is HCI? :: Human-Computer Interaction');
  });
});
