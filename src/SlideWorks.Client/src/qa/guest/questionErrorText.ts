import type { TFunction } from 'i18next';
import { QA_NETWORK_ERROR } from './QuestionsLive';

export type QuestionErrorTextOptions = {
  // The presenter's name, as the copy names them ("Sam has closed questions.").
  presenter: string;
  // While asking is limited: the whole seconds left, from useQuestions().retryIn. 0 or left out otherwise.
  retryIn?: number;
  // The guest's `t`: every sentence below is one literal call (rule 5).
  t: TFunction;
};

// One plain sentence per code (Q4, Q7), so no code reaches a guest. The ones that name the presenter are functions.
const MESSAGES: Record<string, (options: QuestionErrorTextOptions) => string> = {
  questions_closed: ({ presenter, t }) =>
    t('{presenter} has closed questions. You can still upvote.', { presenter }),
  questions_off_here: ({ t }) => t('Questions are off on this slide. You can still upvote.'),
  questions_off: ({ presenter, t }) => t('{presenter} has turned questions off.', { presenter }),
  too_many_questions: ({ retryIn = 0, t }) =>
    retryIn > 0
      ? t('You can ask again in {seconds} s', { seconds: retryIn })
      : t('You’ve asked a lot in the last minute. Wait a moment, then ask again.'),
  too_many_votes: ({ t }) =>
    t('You’ve changed your upvotes a lot in the last minute. Wait a moment, then try again.'),
  new_round: ({ t }) =>
    t('Questions started again, so your question wasn’t sent. Ask it again if it still matters.'),
  stale: ({ t }) =>
    t('The questions changed before your upvote was sent. Check the list and upvote again.'),
  reactions_off: ({ t }) => t('Reactions are off right now.'),
  too_many_reactions: ({ t }) => t('That’s a lot of reactions. Wait a moment, then react again.'),
  too_many_attempts: ({ t }) =>
    t('Too many tries from this network right now. Wait a moment, then try again.'),
  no_session: ({ t }) => t('This talk isn’t live any more.'),
  no_guest: ({ t }) =>
    t(
      'Your browser isn’t keeping this site’s cookie. Allow cookies for this site, then reload the page.',
    ),
  'text: required': ({ t }) => t('Type a question first.'),
  'name: not allowed': ({ presenter, t }) =>
    t('{presenter} has turned names off. Send your question without one.', { presenter }),
  no_question: ({ t }) => t("This question isn't yours to withdraw, or it's gone."),
  answered: ({ presenter, t }) =>
    t('{presenter} has already answered this question.', { presenter }),
  on_screen: ({ presenter, t }) =>
    t("{presenter} is showing this question. You can withdraw it once it's off the screen.", {
      presenter,
    }),
};

const TEXT_AT_MOST = /^text: at most (\d+)$/;
const NAME_AT_MOST = /^name: at most (\d+)$/;
const UNKNOWN_QUESTION = /^picks: unknown question \d+$/;

// What the guest reads for useQuestions().error or usePhoneReactions().error: a code or rule from the server becomes
// a sentence, and the client's own sentence for a call that never reached the server (QA_NETWORK_ERROR) is worded here
// too. Anything else becomes the generic sentence.
export function questionErrorText(error: string, options: QuestionErrorTextOptions): string {
  const { t } = options;
  const message = MESSAGES[error];
  if (message) return message(options);
  const text = TEXT_AT_MOST.exec(error);
  if (text) return t('Keep your question to {max} characters.', { max: text[1] });
  const name = NAME_AT_MOST.exec(error);
  if (name) return t('Keep your name to {max} characters.', { max: name[1] });
  if (UNKNOWN_QUESTION.test(error))
    return t('That question isn’t on the list any more. Check the list and upvote again.');
  if (error === QA_NETWORK_ERROR)
    return t('Your phone couldn’t reach the talk. Check your connection, then try again.');
  return t('Something went wrong on our side. Try again in a moment.');
}
