import { afterEach, describe, expect, it, vi } from 'vitest';
import { splitWords } from './splitWords';

afterEach(() => vi.unstubAllGlobals());

describe('splitWords', () => {
  it('splitWords_WhenEnglishHasPunctuation_ShouldKeepItWithTheWordBefore', () => {
    expect(splitWords('Hello, world. It\'s "fine" - really!', 'en')).toEqual([
      { text: 'Hello,', space: false },
      { text: 'world.', space: true },
      { text: "It's", space: true },
      { text: '"fine"', space: true },
      { text: '-', space: true },
      { text: 'really!', space: true },
    ]);
  });

  it('splitWords_WhenThai_ShouldBreakBetweenWordsWithoutSpaces', () => {
    const text = 'สวัสดีครับวันนี้อากาศดีมาก';
    const expected = [...new Intl.Segmenter('th', { granularity: 'word' }).segment(text)]
      .filter((part) => part.isWordLike)
      .map((part) => part.segment);
    const words = splitWords(text, 'th');
    expect(expected.length).toBeGreaterThan(1);
    expect(words.map((word) => word.text)).toEqual(expected);
    expect(words.every((word) => !word.space)).toBe(true);
    expect(words.map((word) => word.text).join('')).toBe(text);
  });

  it('splitWords_WhenSegmenterIsMissing_ShouldSplitOnWhitespace', () => {
    vi.stubGlobal('Intl', { ...Intl, Segmenter: undefined });
    expect(splitWords('Hello,  big   world.', 'en')).toEqual([
      { text: 'Hello,', space: false },
      { text: 'big', space: true },
      { text: 'world.', space: true },
    ]);
  });
});
