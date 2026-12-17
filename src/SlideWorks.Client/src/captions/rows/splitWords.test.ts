import { afterEach, describe, expect, it, vi } from 'vitest';
import { captionLine } from '../../test-support/fixtures/captions';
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
    const { text, lang } = captionLine('finalTranslated');
    expect(lang).toBe('th');
    const expected = [...new Intl.Segmenter(lang, { granularity: 'word' }).segment(text)]
      .filter((part) => part.isWordLike)
      .map((part) => part.segment);
    const words = splitWords(text, lang);
    expect(expected.length).toBeGreaterThan(1);
    expect(words.map((word) => word.text)).toEqual(expected);
    // a space is set only where the text has whitespace before the word: never inside a run of Thai words
    const gaps = [...text.matchAll(/(\s*)\S+/g)];
    expect(words.filter((word) => word.space)).toHaveLength(
      gaps.filter((gap) => gap[1] && gap.index > 0).length,
    );
    expect(words.filter((word, i) => i > 0 && !word.space).length).toBeGreaterThan(0);
    expect(words.map((word) => word.text).join('')).toBe(text.replace(/\s+/g, ''));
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
