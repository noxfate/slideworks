import { test, expect } from '@playwright/experimental-ct-react';
import type { MountResult } from '@playwright/experimental-ct-react';
import { englishT, languageName, relativeMinutes, uiLanguageOf } from '@slideworks/core/i18n/i18n';
import {
  guestQuestion,
  guestQuestionExample,
  guestQuestions,
  qaRoom,
} from '../../test-support/fixtures/qaStates';
import {
  QA_LIST_TEST_IDS,
  questionNotTranslatedTestId,
  questionMetaTestId,
  questionOriginalTestId,
  questionRowTestId,
  questionSentAsTestId,
  questionShowOriginalTestId,
  questionTextTestId,
  questionTranslatedTestId,
  questionTranslatingTestId,
  questionWithdrawTestId,
} from '../testIds';
import type { GuestQuestion } from '../types';
import { AudienceHarness } from '../../test-support/AudienceHarness';
import { guestView } from '../../test-support/fixtures/guestStates';
import { stubDeckHub } from '../../test-support/stubDeckHub';
import { stubQuestionsApi } from '../../test-support/stubQuestionsApi';
import { QuestionList } from './QuestionList';
import { QuestionsLive } from './QuestionsLive';
import { QuestionsFixture, type QuestionsFixtureProps } from './QuestionsFixture';
import { questionErrorText } from './questionErrorText';

// One question row in every language state (mockup phone states), over QuestionsFixture on a 360 px phone. Each
// question comes from a qaStates sample, so the shapes are the contract's.
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
});

type ListProps = Omit<QuestionsFixtureProps, 'children'>;

const list = (questions: GuestQuestion[], props: ListProps = {}) => (
  <QuestionsFixture questions={questions} {...props}>
    <div style={{ width: 360, padding: 16, background: 'var(--sw-night)' }}>
      <QuestionList presenter="Sam" />
    </div>
  </QuestionsFixture>
);

const own = guestQuestionExample('ownSentAs');
const ownFailed = guestQuestionExample('ownSentAsFailed');
const translated = guestQuestionExample('translated');
const failed = guestQuestionExample('failed');
const pending = guestQuestionExample('pending');

test('QuestionRow_WhenOwnQuestionIsTranslating_ShouldShowTheOriginalAndTranslatingForThePresenter', async ({
  mount,
  page,
}) => {
  const question = { ...own, sentAs: { text: null, language: 'en', state: 'pending' as const } };
  await mount(list([question]));
  await expect(page.getByTestId(questionTextTestId(1))).toHaveText(own.text);
  const box = page.getByTestId(questionSentAsTestId(1));
  await expect(box).toHaveAttribute('data-state', 'pending');
  await expect(box).toHaveText('Translating for Sam…');
  await expect(page.getByTestId(questionWithdrawTestId(1))).toHaveCount(0);
});

test('QuestionRow_WhenOwnQuestionIsTranslated_ShouldShowSentToThePresenterAsWithTheTextAndWithdraw', async ({
  mount,
  page,
}) => {
  await mount(list([own]));
  const box = page.getByTestId(questionSentAsTestId(1));
  await expect(box).toHaveAttribute('data-state', 'translated');
  await expect(box).toContainText('Sent to Sam as');
  await expect(box).toContainText('EN');
  await expect(box).toContainText(own.sentAs?.text ?? '');
  await expect(box).toContainText('Reads wrong?');
  await expect(page.getByTestId(questionWithdrawTestId(1))).toHaveAccessibleName(
    `Withdraw your question: ${own.text}`,
  );
});

test('QuestionRow_WhenOwnTranslationFailed_ShouldSayThePresenterSeesItAsWrittenAndOfferWithdraw', async ({
  mount,
  page,
}) => {
  await mount(list([ownFailed]));
  const box = page.getByTestId(questionSentAsTestId(1));
  await expect(box).toHaveAttribute('data-state', 'failed');
  await expect(box).toContainText('Not translated');
  await expect(box).toContainText('Sam sees it as you wrote it.');
  await expect(page.getByTestId(questionWithdrawTestId(1))).toBeVisible();
});

test('QuestionRow_WhenOwnQuestionIsInTheSpeakersLanguage_ShouldShowNoBox', async ({
  mount,
  page,
}) => {
  const question = { ...own, text: own.sentAs?.text ?? '', sentAs: null };
  await mount(list([question]));
  await expect(page.getByTestId(questionRowTestId(1))).toBeVisible();
  await expect(page.getByTestId(questionSentAsTestId(1))).toHaveCount(0);
  await expect(page.getByTestId(questionWithdrawTestId(1))).toHaveCount(0);
});

test('QuestionRow_WhenOwnQuestionIsAnsweredOrOnScreen_ShouldNotOfferWithdraw', async ({
  mount,
  page,
}) => {
  const answered = { ...own, state: 'answered' as const };
  const onScreen = { ...own, number: 5, onScreen: true };
  await mount(list([answered, onScreen]));
  await expect(page.getByTestId(questionSentAsTestId(1))).toBeVisible();
  await expect(page.getByTestId(questionSentAsTestId(5))).toBeVisible();
  await expect(page.getByTestId(questionWithdrawTestId(1))).toHaveCount(0);
  await expect(page.getByTestId(questionWithdrawTestId(5))).toHaveCount(0);
});

test('QuestionRow_WhenWithdrawIsTapped_ShouldCallWithdrawWithTheNumberOnce', async ({
  mount,
  page,
}) => {
  const calls: number[] = [];
  await mount(list([own], { onWithdraw: (number) => calls.push(number) }));
  await page.getByTestId(questionWithdrawTestId(1)).click();
  expect(calls).toEqual([1]);
});

test('QuestionRow_WhenWithdrawIsRefused_ShouldShowTheRefusalAndKeepTheRow', async ({
  mount,
  page,
}) => {
  const room = qaRoom('open');
  const live = guestView('live', { room });
  await stubDeckHub(page, { audience: { state: live.state } });
  const api = await stubQuestionsApi(page, { view: guestQuestions('ownSentAs', { room }) });
  api.queueWithdraw({ status: 409, json: { error: 'answered' } });
  await mount(
    <AudienceHarness code="482913" view={live}>
      <QuestionsLive code="482913" language="en" room={room} status="live" showing={false}>
        <div style={{ width: 360, padding: 16, background: 'var(--sw-night)' }}>
          <QuestionList presenter="Sam" />
        </div>
      </QuestionsLive>
    </AudienceHarness>,
  );
  await expect(page.getByTestId(questionSentAsTestId(1))).toBeVisible();
  await page.getByTestId(questionWithdrawTestId(1)).click();
  const refusal = questionErrorText('answered', { presenter: 'Sam', t: englishT });
  await expect(page.getByText(refusal)).toBeVisible();
  expect(api.withdrawals).toEqual([1]);
  await expect(page.getByTestId(questionRowTestId(1))).toBeVisible();
  await expect(page.getByTestId(questionWithdrawTestId(1))).toBeEnabled();
});

test('QuestionRow_WhenOthersQuestionIsTranslated_ShouldTagItAndToggleTheOriginalWithItsLanguageName', async ({
  mount,
  page,
}) => {
  await mount(list([translated]));
  await expect(page.getByTestId(questionTranslatedTestId(1))).toHaveText('Translated');
  const toggle = page.getByTestId(questionShowOriginalTestId(1));
  await expect(toggle).toHaveText('Show original');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTestId(questionOriginalTestId(1))).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveText('Hide original');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const box = page.getByTestId(questionOriginalTestId(1));
  await expect(box).toContainText(`Original · ${languageName('en', 'en')}`);
  await expect(box).toContainText(translated.original?.text ?? '');
  await toggle.click();
  await expect(box).toHaveCount(0);
});

test('QuestionRow_WhenOthersTranslationFailed_ShouldShowNotTranslated', async ({ mount, page }) => {
  await mount(list([failed]));
  await expect(page.getByTestId(questionNotTranslatedTestId(2))).toHaveText('Not translated');
  await expect(page.getByTestId(questionShowOriginalTestId(2))).toHaveCount(0);
});

test('QuestionRow_WhenTranslationIsPendingAfterALanguageSwitch_ShouldShowTranslatingAndThenChangeInPlaceKeepingShowOriginal', async ({
  mount,
  page,
}) => {
  const first = guestQuestion(1, { ...translated, votes: 14 });
  const second = { ...pending };
  const component: MountResult = await mount(list([first, second]));
  await page.getByTestId(questionShowOriginalTestId(1)).click();
  await expect(page.getByTestId(questionOriginalTestId(1))).toBeVisible();
  await expect(page.getByTestId(questionTranslatingTestId(2))).toHaveText('Translating…');
  const order = () =>
    page
      .getByTestId(QA_LIST_TEST_IDS.list)
      .locator('li')
      .evaluateAll((rows) => rows.map((r) => r.getAttribute('data-testid')));
  const before = await order();
  expect(before).toEqual([questionRowTestId(1), questionRowTestId(2)]);

  const arrived: GuestQuestion = {
    ...second,
    translation: 'translated',
    original: { text: second.text, language: 'en' },
    text: 'ชิ้นงานที่เล็กที่สุดที่คุณเคยส่งมอบคือชิ้นไหน?',
  };
  await component.update(list([first, arrived]));
  await expect(page.getByTestId(questionTranslatedTestId(2))).toBeVisible();
  await expect(page.getByTestId(questionTranslatingTestId(2))).toHaveCount(0);
  expect(await order()).toEqual(before);
  await expect(page.getByTestId(questionShowOriginalTestId(1))).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(page.getByTestId(questionOriginalTestId(1))).toBeVisible();
  await expect(page.getByTestId(questionOriginalTestId(2))).toHaveCount(0);
});

test('QuestionRow_WhenReadingInThai_ShouldNameTheOriginalLanguageAndAgeInThai', async ({
  mount,
  page,
}) => {
  const ui = uiLanguageOf('th');
  await mount(list([translated]), { hooksConfig: { lang: 'th' } });
  await page.getByTestId(questionShowOriginalTestId(1)).click();
  await expect(page.getByTestId(questionOriginalTestId(1))).toContainText(languageName('en', ui));
  await expect(page.getByTestId(questionMetaTestId(1))).toContainText(
    relativeMinutes(translated.ageMinutes, ui),
  );
});

test('QuestionRow_WhenTheTextMixesThaiAndLatin_ShouldWrapWithoutOverflow', async ({
  mount,
  page,
}) => {
  const long = guestQuestion(1, {
    text: 'ทำไมเราต้องใช้ feature-flags-with-an-extremely-long-name-that-has-no-break-points-anywhere ในการส่งมอบทุกวัน',
  });
  await mount(list([long]));
  const row = page.getByTestId(questionRowTestId(1));
  const fits = await row.evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(fits).toBe(true);
});

test('QuestionRow_WhenTheReaderIsYue_ShouldUseZhHantWords', async ({ mount, page }) => {
  const ui = uiLanguageOf('yue');
  expect(ui).toBe('zh-Hant');
  await mount(list([translated]), { hooksConfig: { lang: 'yue' } });
  await page.getByTestId(questionShowOriginalTestId(1)).click();
  await expect(page.getByTestId(questionOriginalTestId(1))).toContainText(languageName('en', ui));
  await expect(page.getByTestId(questionMetaTestId(1))).toContainText(
    relativeMinutes(translated.ageMinutes, ui),
  );
});

test('screenshot: QuestionRow_WhenOwnQuestionStates_ShouldMatchScreenshot', async ({
  mount,
  page,
}) => {
  const waiting = {
    ...own,
    number: 7,
    sentAs: { text: null, language: 'en', state: 'pending' as const },
  };
  await mount(list([own, { ...ownFailed, number: 8 }, waiting]));
  await expect(page).toHaveScreenshot('question-row-own.png');
});

test('screenshot: QuestionRow_WhenOthersQuestionStates_ShouldMatchScreenshot', async ({
  mount,
  page,
}) => {
  const open = guestQuestions('translated').questions[0];
  await mount(list([open, { ...failed, number: 8 }, { ...pending, number: 9 }]));
  await page.getByTestId(questionShowOriginalTestId(1)).click();
  await expect(page).toHaveScreenshot('question-row-others.png');
});
