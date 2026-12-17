import { englishT } from '@slideworks/core/i18n/i18n';
import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { questionErrorText } from './questionErrorText';
import { QA_NETWORK_ERROR } from './QuestionsLive';

const SAM = { presenter: 'Sam', t: englishT };
const UNKNOWN = 'Something went wrong on our side. Try again in a moment.';

describe('questionErrorText', () => {
  it.each([
    ['questions_closed', 'Sam has closed questions. You can still upvote.'],
    ['questions_off_here', 'Questions are off on this slide. You can still upvote.'],
    ['questions_off', 'Sam has turned questions off.'],
    ['too_many_questions', 'You’ve asked a lot in the last minute. Wait a moment, then ask again.'],
    [
      'too_many_votes',
      'You’ve changed your upvotes a lot in the last minute. Wait a moment, then try again.',
    ],
    [
      'stale',
      'The questions changed before your upvote was sent. Check the list and upvote again.',
    ],
    [
      'new_round',
      'Questions started again, so your question wasn’t sent. Ask it again if it still matters.',
    ],
    ['reactions_off', 'Reactions are off right now.'],
    ['too_many_reactions', 'That’s a lot of reactions. Wait a moment, then react again.'],
    [
      'too_many_attempts',
      'Too many tries from this network right now. Wait a moment, then try again.',
    ],
    ['no_session', 'This talk isn’t live any more.'],
    [
      'no_guest',
      'Your browser isn’t keeping this site’s cookie. Allow cookies for this site, then reload the page.',
    ],
    ['text: required', 'Type a question first.'],
    ['text: at most 200', 'Keep your question to 200 characters.'],
    ['name: at most 30', 'Keep your name to 30 characters.'],
    ['name: not allowed', 'Sam has turned names off. Send your question without one.'],
    [
      'picks: unknown question 7',
      'That question isn’t on the list any more. Check the list and upvote again.',
    ],
  ])('gives the guest a sentence for %s', (error, text) => {
    expect(questionErrorText(error, SAM)).toBe(text);
  });

  it('names the presenter it is given', () => {
    expect(questionErrorText('questions_closed', { presenter: 'Ana', t: englishT })).toBe(
      'Ana has closed questions. You can still upvote.',
    );
  });

  it('counts down too_many_questions while retryIn is above 0', () => {
    expect(
      questionErrorText('too_many_questions', { presenter: 'Sam', retryIn: 42, t: englishT }),
    ).toBe('You can ask again in 42 s');
  });

  it('questionErrorText_WhenWithdrawRefused_ShouldGiveTheC8Sentence', () => {
    expect(questionErrorText('no_question', SAM)).toBe(
      "This question isn't yours to withdraw, or it's gone.",
    );
    expect(questionErrorText('answered', SAM)).toBe('Sam has already answered this question.');
    expect(questionErrorText('on_screen', SAM)).toBe(
      "Sam is showing this question. You can withdraw it once it's off the screen.",
    );
  });

  it('questionErrorText_WhenNetworkError_ShouldWordItThroughT', () => {
    const asked: string[] = [];
    const t = ((key: string) => {
      asked.push(key);
      return `T(${key})`;
    }) as unknown as TFunction;
    expect(questionErrorText(QA_NETWORK_ERROR, { presenter: 'Sam', t })).toBe(
      `T(${QA_NETWORK_ERROR})`,
    );
    expect(asked).toEqual([QA_NETWORK_ERROR]);
  });

  it('questionErrorText_WhenAnyCodeInEnglish_ShouldNeverReturnTheCode', () => {
    const codes = [
      'questions_closed',
      'no_question',
      'answered',
      'on_screen',
      'text: required',
      'stale',
    ];
    for (const code of codes) expect(questionErrorText(code, SAM)).toMatch(/ .*[.!?]$/);
  });

  it.each([
    'Request failed (400)',
    'Request failed (413)',
    'Some other sentence a provider might write.',
    'some_new_code',
    'picks: duplicate',
    'picks: at most 1000',
    'emoji: unknown',
  ])('never shows a code or rule it does not know: %s', (error) => {
    expect(questionErrorText(error, SAM)).toBe(UNKNOWN);
  });
});
