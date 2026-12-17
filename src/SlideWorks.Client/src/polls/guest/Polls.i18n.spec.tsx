import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import { createI18n } from '@slideworks/core/i18n';
import { guestPoll, pollActivity, pollTally } from '../../test-support/fixtures/pollStates';
import { POLL_CARD_TEST_IDS } from '../testIds';
import type { PollActivity } from '../types';
import { PollAnswerFixture } from './PollAnswerFixture';
import { PollAnswerKept } from './PollAnswerKept';
import { PollCard } from './PollCard';
import { pollErrorText } from './pollErrorText';

// The guest's poll card read in the four checked languages on a 360 px phone: our words fit their room and none is a
// raw template. The question and the options are deck content and stay as the deck wrote them.
const LANGS = ['en', 'de', 'th', 'ja'] as const;
type Lang = (typeof LANGS)[number];
const T = POLL_CARD_TEST_IDS;
const Title = (lang: Lang) => lang[0].toUpperCase() + lang.slice(1);

const one = (overrides: Partial<PollActivity> = {}) =>
  pollActivity('open', {
    pick: 'one',
    max: null,
    results: 'live',
    roomSeesCounts: true,
    ...overrides,
  });
const several = (overrides: Partial<PollActivity> = {}) =>
  pollActivity('open', {
    pick: 'upTo',
    max: 2,
    results: 'live',
    roomSeesCounts: true,
    ...overrides,
  });
const EIGHT = Array.from({ length: 8 }, (_, i) => `Option number ${i + 1}`);
const TALLY = pollTally({ counts: [8, 18, 11, 4], answered: 41 });

const card = (props: Partial<Parameters<typeof PollAnswerFixture>[0]>, activity: PollActivity) => (
  <PollAnswerFixture {...props}>
    <PollCard activity={activity} presenter="Sam" />
  </PollAnswerFixture>
);

const states = (lang: Lang) => ({
  Open: card({}, one()),
  OpenMultiple: card({ picks: [0, 2], pick: 'upTo', max: 2 }, several()),
  ManyOptions: (
    <div style={{ display: 'flex', height: 560, flexDirection: 'column' }}>
      {card({ picks: [0], pick: 'upTo', max: 3 }, several({ options: EIGHT, max: 3 }))}
    </div>
  ),
  Answered: card(
    {
      picks: [1],
      mine: { picks: [1], revision: 1 },
      tally: pollTally({ counts: [7, 17, 10, 4], answered: 38 }),
    },
    one(),
  ),
  AnsweredHidden: (() => {
    const hidden = guestPoll('hidden');
    return card(
      { picks: hidden.mine!.picks, mine: hidden.mine, tally: hidden.tally },
      hidden.activity!,
    );
  })(),
  Kept: <PollAnswerKept activity={several()} revision={1} />,
  VerdictRight: card(
    { picks: [0], mine: { picks: [0], revision: 1 }, tally: TALLY },
    pollActivity('closed', { correct: 1 }),
  ),
  VerdictMissed: card(
    { picks: [1], mine: { picks: [1], revision: 1 }, tally: TALLY },
    pollActivity('closed', { correct: 0 }),
  ),
  Queued: card({ state: 'queued', picks: [1] }, one()),
  Conflict: card({ state: 'conflict', picks: [2] }, one({ number: 2 })),
  Failed: card(
    {
      state: 'failed',
      picks: [1],
      error: pollErrorText({ kind: 'refused', code: 'too_many_attempts' }, createI18n(lang).t),
    },
    one(),
  ),
  Closed: card(
    { picks: [1], mine: { picks: [1], revision: 1 }, tally: TALLY },
    pollActivity('closed'),
  ),
  ClosedNoAnswer: card({ tally: TALLY }, pollActivity('closed')),
  NotOpen: card({}, guestPoll('notOpen').activity!),
});

type StateName = keyof ReturnType<typeof states>;
const SHOT: StateName[] = [
  'Open',
  'ManyOptions',
  'VerdictRight',
  'VerdictMissed',
  'Queued',
  'Conflict',
  'Closed',
  'Answered',
  'Kept',
  'OpenMultiple',
  'Failed',
  'NotOpen',
];

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
});

// Every control and tag of the card, and each one's overflow in the page.
async function overflowing(page: Page) {
  return page.evaluate(() => {
    const selector =
      'button, label, input, [role="status"], [role="alert"], [data-testid^="poll-"]';
    return [...document.querySelectorAll<HTMLElement>(selector)]
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
      .filter(
        (el) =>
          getComputedStyle(el).overflowY !== 'auto' && getComputedStyle(el).overflowY !== 'scroll',
      )
      .map(
        (el) =>
          `${el.dataset.testid ?? el.tagName}: ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`,
      );
  });
}

// Visible text and aria-labels, to look for a template left unformatted.
async function shownWords(page: Page) {
  return page.evaluate(() => {
    const labels = [...document.querySelectorAll('[aria-label]')].map((el) =>
      el.getAttribute('aria-label'),
    );
    return [document.body.innerText, ...labels].join('\n');
  });
}

for (const lang of LANGS) {
  for (const name of SHOT) {
    test(`screenshot: Polls_When${name}In${Title(lang)}_ShouldMatchScreenshot`, async ({
      mount,
      page,
    }) => {
      if (name === 'ManyOptions') await page.setViewportSize({ width: 360, height: 640 });
      await mount(states(lang)[name], { hooksConfig: { lang } });
      await expect(page.getByTestId(T.card)).toBeVisible();
      await expect(page).toHaveScreenshot({ maxDiffPixels: 100 });
    });
  }

  test(`Polls_WhenReadIn${Title(lang)}_ShouldFitEveryOptionButtonAndFoot`, async ({
    mount,
    page,
  }) => {
    for (const name of Object.keys(states(lang)) as StateName[]) {
      const component = await mount(states(lang)[name], { hooksConfig: { lang } });
      await expect(page.getByTestId(T.card)).toBeVisible();
      expect(await overflowing(page), `${name} in ${lang}`).toEqual([]);
      await component.unmount();
    }
  });

  test(`Polls_WhenReadIn${Title(lang)}_ShouldShowNoTemplateText`, async ({ mount, page }) => {
    for (const name of Object.keys(states(lang)) as StateName[]) {
      const component = await mount(states(lang)[name], { hooksConfig: { lang } });
      await expect(page.getByTestId(T.card)).toBeVisible();
      expect(await shownWords(page), `${name} in ${lang}`).not.toMatch(/[{}#]/);
      await component.unmount();
    }
  });
}

const COUNTS = [0, 1, 2, 21] as const;

for (const lang of ['de', 'ja'] as const) {
  test(`Polls_WhenTheFootCountsVotes_ShouldUseTheLanguagesPluralForms_${Title(lang)}`, async ({
    mount,
    page,
  }) => {
    const t = createI18n(lang).t;
    for (const count of COUNTS) {
      const component = await mount(
        card(
          {
            picks: [1],
            mine: { picks: [1], revision: 1 },
            tally: pollTally({ counts: [count, 0, 0, 0], answered: count }),
          },
          one(),
        ),
        { hooksConfig: { lang } },
      );
      await expect(page.getByTestId(T.answered)).toHaveText(
        t('{count, plural, one {# answer so far} other {# answers so far}}', { count }),
      );
      await component.unmount();
    }
  });
}

test('Polls_WhenTheReaderIsYue_ShouldShowZhHantWords', async ({ mount, page }) => {
  await mount(card({}, one()), { hooksConfig: { lang: 'yue' } });

  await expect(page.getByTestId(T.tapHint)).toContainText(
    createI18n('zh-Hant').t('Tap an answer to send it.'),
  );
});
