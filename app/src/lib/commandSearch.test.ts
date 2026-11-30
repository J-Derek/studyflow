import { describe, expect, it } from 'vitest';
import { filterCommands } from './commandSearch';

const item = (category: string, text: string) => ({ category, text });

describe('filterCommands', () => {
  it('matches the text (a note body too), ignoring case', () => {
    const items = [item('Notes', 'Lecture 3 ... Photosynthesis'), item('Notes', 'Groceries')];
    expect(filterCommands(items, 'PHOTOSYN').map((i) => i.text)).toEqual(['Lecture 3 ... Photosynthesis']);
  });

  it('caps each group, keeping the rest of the groups', () => {
    const items = [...Array.from({ length: 8 }, (_, i) => item('Notes', `n${i}`)), item('Courses', 'n-course')];
    const out = filterCommands(items, 'n', 3);
    expect(out.filter((i) => i.category === 'Notes')).toHaveLength(3);
    expect(out.filter((i) => i.category === 'Courses')).toHaveLength(1);
  });

  it('shows the first items of each group when the query is empty', () => {
    const items = [item('A', '1'), item('A', '2'), item('B', '3')];
    expect(filterCommands(items, '  ', 1).map((i) => i.text)).toEqual(['1', '3']);
  });
});
