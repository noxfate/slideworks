import { englishT } from '@slideworks/core/i18n';
import { describe, expect, it } from 'vitest';
import { openResponseErrorSentence } from './errors';

const FAILED = 'That didn’t go through. Try again.';

describe('openResponseErrorSentence', () => {
  it('OpenResponseErrorSentence_WhenTheCodeIsProfane_ShouldReturnItsSentence', () => {
    expect(openResponseErrorSentence('profane', englishT)).toBe(
      'That word isn’t allowed here. Try a different one.',
    );
  });

  it('OpenResponseErrorSentence_WhenTheCodeIsUnknown_ShouldReturnTheFailedSentence', () => {
    expect(openResponseErrorSentence('toString', englishT)).toBe(FAILED);
    expect(openResponseErrorSentence(undefined, englishT)).toBe(FAILED);
  });

  it.each([
    ['required', 'Type something first.'],
    ['too_many_words', 'Send at most 3 words.'],
    ['word_too_long', 'Each word can be at most 25 characters.'],
    ['text_too_long', 'Your answer can be at most 200 characters.'],
    ['profane', 'That word isn’t allowed here. Try a different one.'],
    ['too_many_answers', 'You’re sending too fast. Wait a moment and try again.'],
    ['stale', 'The question moved on. Check it and send again.'],
    ['wrong_phase', 'This question isn’t taking answers right now.'],
  ])(
    'OpenResponseErrorSentence_WhenEachKnownCode_ShouldReturnItsOwnSentence_%s',
    (code, sentence) => {
      expect(openResponseErrorSentence(code, englishT)).toBe(sentence);
    },
  );
});
