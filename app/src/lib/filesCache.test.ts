import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAllFilesCache,
  dropCachedNoteFiles,
  getCachedNoteFiles,
  setCachedCloudFiles,
  summarizeCachedFiles
} from './filesCache';

describe('filesCache', () => {
  beforeEach(() => {
    clearAllFilesCache();
  });

  it('reads and summarizes cached PDF and non-PDF counts synchronously in 0ms', () => {
    setCachedCloudFiles(
      'course_c1',
      [
        { id: '1', name: 'Lecture-1.pdf', size: 1024, type: 'application/pdf' },
        { id: '2', name: 'Past-Paper.pdf', size: 2048, type: 'application/pdf' }
      ],
      'user:u1'
    );
    expect(getCachedNoteFiles('course_c1', 'user:u1')?.cloud).toHaveLength(2);
    expect(summarizeCachedFiles(['course_c1'], 'user:u1')).toEqual({
      total: 2,
      pdfs: 2,
      label: '2 PDFs'
    });

    setCachedCloudFiles(
      'note_n1',
      [{ id: '3', name: 'Slides.pptx', size: 4096, type: 'application/vnd.ms-powerpoint' }],
      'user:u1'
    );
    expect(summarizeCachedFiles(['course_c1', 'note_n1'], 'user:u1')).toEqual({
      total: 3,
      pdfs: 2,
      label: '3 files (2 PDFs)'
    });
  });

  it('isolates owners and clears cleanly on sign-out', () => {
    setCachedCloudFiles('n1', [{ id: '1', name: 'A.pdf', size: 100, type: 'application/pdf' }], 'user:alice');
    expect(getCachedNoteFiles('n1', 'user:bob')).toBeNull();
    dropCachedNoteFiles('n1', 'user:alice');
    expect(getCachedNoteFiles('n1', 'user:alice')).toBeNull();

    setCachedCloudFiles('n2', [{ id: '2', name: 'B.pdf', size: 100, type: 'application/pdf' }], 'user:alice');
    clearAllFilesCache();
    expect(getCachedNoteFiles('n2', 'user:alice')).toBeNull();
  });
});
