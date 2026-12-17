import { useState } from 'react';
import { languageName, relativeMinutes } from '@slideworks/core/i18n/i18n';
import { useAppLanguage } from '../../i18n/AppLanguage';
import { useT } from '../../i18n/useT';
import { languageOf } from '../../translations/languages';
import {
  questionAnsweredTestId,
  questionHiddenTestId,
  questionMetaTestId,
  questionNoVoteTestId,
  questionNotTranslatedTestId,
  questionOnScreenTestId,
  questionOriginalTestId,
  questionRowTestId,
  questionSentAsTestId,
  questionShowOriginalTestId,
  questionTextTestId,
  questionTranslatedTestId,
  questionTranslatingTestId,
  questionUpvoteTestId,
  questionVotesTestId,
  questionWaitingTestId,
  questionWithdrawTestId,
  questionYouTestId,
} from '../testIds';
import type { GuestQuestion } from '../types';
import { useQuestions } from './useQuestions';

export type QuestionRowProps = {
  question: GuestQuestion;
  presenter: string;
};

const TAG =
  'rounded-[4px] px-[5px] py-[3px] text-[9.5px] leading-none font-bold tracking-[.06em] uppercase not-italic';

// What stands in place of the upvote on a question that can't be upvoted: the guest's own waiting (…) and hidden (–)
// ones, and an answered one (✓). Decoration only: the row's tags and meta say the same in words.
const HELD: Partial<
  Record<GuestQuestion['state'], { mark: string; testId: (n: number) => string; className: string }>
> = {
  waiting: { mark: '…', testId: questionNoVoteTestId, className: 'border-dashed text-[#b45309]' },
  hidden: { mark: '–', testId: questionNoVoteTestId, className: 'border-dashed text-(--sw-muted)' },
  answered: {
    mark: '✓',
    testId: questionAnsweredTestId,
    className: 'border-transparent bg-(--sw-good-soft) text-(--sw-good-ink)',
  },
};

const BOX: Record<NonNullable<GuestQuestion['sentAs']>['state'], string> = {
  pending: 'border-(--sw-grid) bg-[#f6f7f9] text-(--sw-muted)',
  translated: 'border-[#d9cffd] bg-[#f1edff] text-[#241a52]',
  failed: 'border-[#fde68a] bg-[#fffbeb] text-[#78350f]',
};

// The short label of the speaker's language. SentAs.language is always a catalogue code (C8), so a miss is a broken
// contract and says so.
function languageTag(code: string) {
  const language = languageOf(code);
  if (language === undefined) throw new Error(`SentAs.language "${code}" is not a catalogue code`);
  return language.short;
}

// A small spinner that holds still under reduced motion.
function Spinner() {
  return (
    <span
      aria-hidden
      className="inline-block size-2 animate-spin rounded-full border-[1.5px] border-current border-t-transparent motion-reduce:animate-none"
    />
  );
}

// One question in the list: the upvote toggle (from useQuestions' mine and toggleVote), its text, its meta and its tags.
// Only an open question has the toggle; its count is the hook's, so the row shows it as is. The list never shows who
// upvoted. Text and name are text nodes. The row takes focus from code (tabIndex -1), so focus can move to a new
// question after sending.
export function QuestionRow({ question, presenter }: QuestionRowProps) {
  const { mine, toggleVote, withdraw } = useQuestions();
  const { ui } = useAppLanguage();
  const t = useT();
  // Whether "Show original" is open, and whether a withdraw is out. Per row, so a re-read in place keeps them.
  const [originalOpen, setOriginalOpen] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const {
    number,
    text,
    name,
    ageMinutes,
    state,
    votes,
    onScreen,
    yours,
    translation,
    original,
    sentAs,
  } = question;
  const held = HELD[state];
  const pressed = mine.picks.includes(number);
  const dim = state === 'answered' || state === 'hidden';
  // Named here, not compared inside the markup, so the lint rule for bare text sees only what a guest reads.
  const isAnswered = state === 'answered';
  const isWaiting = state === 'waiting';
  const isHidden = state === 'hidden';
  const isOpenOnScreen = onScreen && state === 'open';
  const isTranslated = !yours && translation === 'translated';
  const isFailed = !yours && translation === 'failed';
  const isPending = !yours && translation === 'pending';
  const sentAsPending = sentAs?.state === 'pending';
  const sentAsTranslated = sentAs?.state === 'translated';
  const sentAsFailed = sentAs?.state === 'failed';
  const canWithdraw = (sentAsTranslated || sentAsFailed) && !isAnswered && !onScreen;

  return (
    <li
      data-testid={questionRowTestId(number)}
      tabIndex={-1}
      className="grid grid-cols-[44px_minmax(0,1fr)] items-start gap-2.5 border-t border-(--sw-grid) py-2 outline-none first:border-t-0 focus-visible:outline-2 focus-visible:outline-(--sw-accent)"
    >
      {held ? (
        <span
          aria-hidden
          data-testid={held.testId(number)}
          className={`grid min-h-11 w-11 place-items-center rounded-[10px] border-[1.5px] border-(--sw-grid) text-[15px] font-bold ${held.className}`}
        >
          {held.mark}
        </span>
      ) : (
        <button
          type="button"
          data-testid={questionUpvoteTestId(number)}
          aria-pressed={pressed}
          aria-label={t('Upvote, {votes, plural, one {# vote} other {# votes}}: {question}', {
            votes,
            question: text,
          })}
          onClick={() => toggleVote(number)}
          className={`grid min-h-11 w-11 cursor-pointer place-items-center content-center gap-0.5 rounded-[10px] border-[1.5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--sw-accent) ${pressed ? 'border-(--sw-accent) bg-(--sw-accent-light) text-(--sw-accent)' : 'border-(--sw-grid) bg-white text-(--sw-muted)'}`}
        >
          {/* Filled when upvoted, an outline when not, so the state isn't carried by colour alone. */}
          <span aria-hidden className="text-[9px] leading-none">
            {pressed ? '▲' : '△'}
          </span>
          <span
            aria-hidden
            data-testid={questionVotesTestId(number)}
            className={`text-[13.5px] leading-none font-bold tabular-nums ${pressed ? 'text-(--sw-accent-dark)' : 'text-(--sw-ink)'}`}
          >
            {votes}
          </span>
        </button>
      )}
      <div className="min-w-0">
        <p
          data-testid={questionTextTestId(number)}
          className={`text-[13px] leading-[1.32] font-medium [overflow-wrap:anywhere] ${dim ? 'text-(--sw-muted)' : 'text-(--sw-ink)'}`}
        >
          {text}
        </p>
        <div className="mt-[3px] flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-(--sw-muted)">
          {yours && (
            <em
              data-testid={questionYouTestId(number)}
              className={`${TAG} bg-(--sw-accent-light) text-(--sw-accent-dark)`}
            >
              {t('You')}
            </em>
          )}
          <span className="[overflow-wrap:anywhere]">
            <span data-testid={questionMetaTestId(number)}>
              {t('{name} · {age}', {
                name: name ?? t('Anonymous'),
                age: relativeMinutes(ageMinutes, ui),
              })}
            </span>
            {isAnswered && (
              <span data-testid={questionVotesTestId(number)}>
                {` ${t('· {votes, plural, one {# vote} other {# votes}}', { votes })}`}
              </span>
            )}
          </span>
          {isWaiting && (
            <em
              data-testid={questionWaitingTestId(number)}
              className={`${TAG} bg-[#fef3c7] text-[#92400e]`}
            >
              {t('Waiting for {presenter}', { presenter })}
            </em>
          )}
          {isHidden && (
            <em
              data-testid={questionHiddenTestId(number)}
              className={`${TAG} bg-[#f1f2f5] text-(--sw-muted)`}
            >
              {t('Not shown to the room')}
            </em>
          )}
          {isOpenOnScreen && (
            <em
              data-testid={questionOnScreenTestId(number)}
              className={`${TAG} bg-(--sw-good-soft) text-(--sw-good-ink)`}
            >
              {t('On screen now')}
            </em>
          )}
          {isTranslated && (
            <>
              <em
                data-testid={questionTranslatedTestId(number)}
                className={`${TAG} bg-[#f1edff] text-[#4c2fc4]`}
              >
                {t('Translated')}
              </em>
              {original && (
                <button
                  type="button"
                  data-testid={questionShowOriginalTestId(number)}
                  aria-expanded={originalOpen}
                  aria-controls={questionOriginalTestId(number)}
                  onClick={() => setOriginalOpen((open) => !open)}
                  className="cursor-pointer py-1 text-[11px] leading-none font-semibold text-(--sw-accent) focus-visible:rounded-[3px] focus-visible:outline-2 focus-visible:outline-(--sw-accent)"
                >
                  {originalOpen ? t('Hide original') : t('Show original')}
                </button>
              )}
            </>
          )}
          {isFailed && (
            <em
              data-testid={questionNotTranslatedTestId(number)}
              className={`${TAG} bg-[#fef3c7] text-[#92400e]`}
            >
              {t('Not translated')}
            </em>
          )}
          {isPending && (
            <em
              data-testid={questionTranslatingTestId(number)}
              className={`${TAG} inline-flex items-center gap-1 bg-[#f1f2f5] text-(--sw-muted)`}
            >
              <Spinner />
              {t('Translating…')}
            </em>
          )}
        </div>
        {isTranslated && original && originalOpen && (
          <div
            id={questionOriginalTestId(number)}
            data-testid={questionOriginalTestId(number)}
            className="mt-1.5 grid gap-1 rounded-md border border-(--sw-grid) bg-[#f6f7f9] px-2 py-1.5 text-[12px] leading-[1.35] text-(--sw-ink)"
          >
            <small className="text-[9.5px] leading-none font-semibold tracking-[.06em] text-(--sw-muted) uppercase">
              {t('Original · {language}', { language: languageName(original.language, ui) })}
            </small>
            <span className="[overflow-wrap:anywhere]">{original.text}</span>
          </div>
        )}
        {yours && sentAs && (
          <div
            data-testid={questionSentAsTestId(number)}
            data-state={sentAs.state}
            className={`mt-1.5 grid gap-[3px] rounded-[7px] border px-[9px] py-[7px] text-[12px] leading-[1.35] ${BOX[sentAs.state]}`}
          >
            {sentAsPending && (
              <span className="flex items-center gap-[7px] text-[11.5px]">
                <Spinner />
                {t('Translating for {presenter}…', { presenter })}
              </span>
            )}
            {sentAsTranslated && (
              <>
                <small className="flex items-center gap-1.5 text-[9.5px] leading-[1.2] font-bold tracking-[.06em] text-[#4c2fc4] uppercase">
                  {t('Sent to {presenter} as', { presenter })}
                  <span className="rounded-[4px] bg-white/70 px-[5px] py-[3px] leading-none font-semibold tracking-[.02em] whitespace-nowrap normal-case">
                    {languageTag(sentAs.language)}
                  </span>
                </small>
                <span className="[overflow-wrap:anywhere]">{sentAs.text}</span>
              </>
            )}
            {sentAsFailed && (
              <>
                <small className="text-[9.5px] leading-[1.2] font-bold tracking-[.06em] text-[#92400e] uppercase">
                  {t('Not translated')}
                </small>
                {t('{presenter} sees it as you wrote it.', { presenter })}
              </>
            )}
            {canWithdraw && (
              <span className="mt-[3px] flex items-center gap-1.5 border-t border-dashed border-current/25 pt-[5px] text-[11px] text-(--sw-muted)">
                {t('Reads wrong?')}
                <button
                  type="button"
                  data-testid={questionWithdrawTestId(number)}
                  aria-label={t('Withdraw your question: {question}', { question: text })}
                  disabled={withdrawing}
                  onClick={() => {
                    setWithdrawing(true);
                    void withdraw(number).finally(() => setWithdrawing(false));
                  }}
                  className="cursor-pointer py-[3px] text-[11px] leading-none font-semibold text-(--sw-accent) focus-visible:rounded-[3px] focus-visible:outline-2 focus-visible:outline-(--sw-accent) disabled:cursor-default disabled:opacity-60"
                >
                  {t('Withdraw')}
                </button>
              </span>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
