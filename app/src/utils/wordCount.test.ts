import { describe, expect, it } from 'vitest';
import { readTimeMinutes, wordCountOf } from './wordCount';

describe('wordCountOf & readTimeMinutes', () => {
  it('returns 0 for blank text', () => {
    expect(wordCountOf('   ')).toBe(0);
    expect(readTimeMinutes('   ')).toBe(0);
  });

  it('rounds reading time at ~200 wpm with 1 min minimum', () => {
    expect(readTimeMinutes('short note here')).toBe(1);
    const fourHundredWords = Array.from({ length: 400 }, () => 'word').join(' ');
    expect(readTimeMinutes(fourHundredWords)).toBe(2);
  });
});
