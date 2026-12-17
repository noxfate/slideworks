import { englishT } from '@slideworks/core/i18n';
import { describe, expect, it } from 'vitest';
import { pollErrorText } from './pollErrorText';

const GENERIC = 'Something went wrong on our side. Try again in a moment.';
const refused = (code: string) => pollErrorText({ kind: 'refused', code }, englishT);

describe('pollErrorText', () => {
  it.each([
    [
      'too_many_answers',
      'You’ve changed your answer a lot in the last minute. Wait a moment, then send it again.',
    ],
    [
      'too_many_attempts',
      'Too many tries from this network right now. Wait a moment, then try again.',
    ],
    ['no_session', 'This talk isn’t live any more.'],
    [
      'no_guest',
      'Your browser isn’t keeping this site’s cookie. Allow cookies for this site, then reload the page.',
    ],
    ['picks: required', 'Pick an answer first.'],
    ['picks: pick one', 'Pick just one answer.'],
    ['picks: duplicate', 'Each answer can be picked only once.'],
  ])('PollErrorText_WhenRefusedWithAKnownCode_ShouldReturnItsSentence_%s', (code, sentence) => {
    expect(refused(code)).toBe(sentence);
  });

  it('PollErrorText_WhenAtMostOne_ShouldSaySingularAnswer', () => {
    expect(refused('picks: at most 1')).toBe('Pick up to 1 answer.');
  });

  it('PollErrorText_WhenAtMostThree_ShouldSayPluralAnswers', () => {
    expect(refused('picks: at most 3')).toBe('Pick up to 3 answers.');
  });

  it('PollErrorText_WhenUnknownOption_ShouldAskToPickAgain', () => {
    expect(refused('picks: unknown option 7')).toBe(
      'That option isn’t on this poll any more. Pick again.',
    );
  });

  it('PollErrorText_WhenCodeIsUnknownOrObjectKey_ShouldReturnTheGenericSentence', () => {
    expect(refused('toString')).toBe(GENERIC);
    expect(refused('something_new')).toBe(GENERIC);
  });

  it('PollErrorText_WhenNetwork_ShouldAskToCheckTheConnection', () => {
    expect(pollErrorText({ kind: 'network' }, englishT)).toBe(
      'Your phone couldn’t reach the talk. Check your connection, then try again.',
    );
  });

  it('PollErrorText_WhenClosedBeforeSent_ShouldSayThePollClosed', () => {
    expect(pollErrorText({ kind: 'closedBeforeSent' }, englishT)).toBe(
      'The poll closed before your answer could be sent.',
    );
  });
});
