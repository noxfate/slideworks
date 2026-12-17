import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FixedAppLanguage } from '../../test-support/FixedAppLanguage';
import { guestQuestion, guestQuestions } from '../../test-support/fixtures/qaStates';
import { QuestionList } from './QuestionList';
import { QuestionsFixture } from './QuestionsFixture';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const VIEW = guestQuestions('view');

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  container = document.createElement('div');
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
});

const render = (language: string, questions = VIEW.questions) =>
  act(() =>
    root.render(
      <FixedAppLanguage language={language}>
        <QuestionsFixture room={VIEW.room} questions={questions} mine={VIEW.mine}>
          <QuestionList presenter="Sam" />
        </QuestionsFixture>
      </FixedAppLanguage>,
    ),
  );

const announcement = () => container.querySelector('[aria-live="polite"]')?.textContent;

describe('QuestionList announcement', () => {
  it('QuestionList_WhenLanguageSwitchesInsideTheCooldown_ShouldAnnounceInTheNewLanguage', async () => {
    render('en');
    await act(async () => vi.advanceTimersByTimeAsync(10));
    expect(announcement()).toBe('3 open questions');

    // The count changes and is announced; the quiet period starts.
    render('en', [...VIEW.questions, guestQuestion(6, { number: 7, text: 'A new question' })]);
    await act(async () => vi.advanceTimersByTimeAsync(10));
    expect(announcement()).toBe('4 open questions');

    // Another change is held back by the cooldown while the language switches.
    render('x-pseudo', [
      ...VIEW.questions,
      guestQuestion(6, { number: 7, text: 'A new question' }),
      guestQuestion(6, { number: 8, text: 'Another question' }),
    ]);
    await act(async () => vi.advanceTimersByTimeAsync(10));

    const heard = announcement();
    expect(heard).not.toBe('4 open questions');
    expect(heard).toContain('4');
    expect(heard).not.toMatch(/open questions$/);
  });
});
