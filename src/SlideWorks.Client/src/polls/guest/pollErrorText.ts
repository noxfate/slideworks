import type { TFunction } from '@slideworks/core/i18n';

// A failed poll call, as the session holds it: the code, never the sentence, so it re-words when the language changes.
export type PollFailure =
  { kind: 'network' } | { kind: 'closedBeforeSent' } | { kind: 'refused'; code: string };

const AT_MOST = /^picks: at most (\d+)$/;
const UNKNOWN_OPTION = /^picks: unknown option \d+$/;

// What the card says under "Your answer wasn't sent.", one plain sentence per refusal (SW-271 D1), so no code or
// platform message ever reaches a guest. A picks rule the server names is reworded too; anything not listed is
// the generic sentence.
export function pollErrorText(failure: PollFailure, t: TFunction): string {
  if (failure.kind === 'network')
    return t('Your phone couldn’t reach the talk. Check your connection, then try again.');
  if (failure.kind === 'closedBeforeSent')
    return t('The poll closed before your answer could be sent.');
  const { code } = failure;
  const max = AT_MOST.exec(code);
  if (max)
    return t('Pick up to {max, plural, one {# answer} other {# answers}}.', {
      max: Number(max[1]),
    });
  if (UNKNOWN_OPTION.test(code)) return t('That option isn’t on this poll any more. Pick again.');
  switch (code) {
    case 'too_many_answers':
      return t(
        'You’ve changed your answer a lot in the last minute. Wait a moment, then send it again.',
      );
    case 'too_many_attempts':
      return t('Too many tries from this network right now. Wait a moment, then try again.');
    case 'no_session':
      return t('This talk isn’t live any more.');
    case 'no_guest':
      return t(
        'Your browser isn’t keeping this site’s cookie. Allow cookies for this site, then reload the page.',
      );
    case 'picks: required':
      return t('Pick an answer first.');
    case 'picks: pick one':
      return t('Pick just one answer.');
    case 'picks: duplicate':
      return t('Each answer can be picked only once.');
    default:
      return t('Something went wrong on our side. Try again in a moment.');
  }
}
