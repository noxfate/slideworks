import { test, expect } from '@playwright/experimental-ct-react';
import type { JSX } from 'react';
import type { Page } from 'playwright/test';
import { createI18n, uiLanguageOf } from '@slideworks/core/i18n/i18n';
import type { DeckPlaySlide } from '../../api/types';
import { expectNoCrampedScreenBoxes, expectNoTemplateWords } from '../../guest/i18nFitBoxes';
import { ScreenLanguage } from '../../i18n/ScreenLanguage';
import { OpenResponseScreenLive } from '../../openResponses/OpenResponseScreenLive';
import type { OpenResponseControlView } from '../../openResponses/types';
import { Player } from '../../player/Player';
import { POLL_SLIDE_TEST_IDS as POLL } from '../../polls/testIds';
import type { PollControlView } from '../../polls/types';
import { QaScreenLive } from '../../qa/screen/QaScreenLive';
import { QaScreenFixture } from '../../qa/screen/QaScreenFixture';
import { QA_CARD_TEST_IDS as CARD, QA_SLIDE_TEST_IDS as QA } from '../../qa/testIds';
import type { QaControlView, QaQuestion } from '../../qa/types';
import { guestView } from '../../test-support/fixtures/guestStates';
import { LAYOUT_SLOTS } from '../../test-support/fixtures/layoutSlots';
import { lookViewOf } from '../../test-support/fixtures/lookViewOf';
import { pollControlView } from '../../test-support/fixtures/pollStates';
import { qaControlView } from '../../test-support/fixtures/qaStates';
import { QA_SLIDE_NUMBER, deckPlay, deckPlayWithQa } from '../../test-support/fixtures/screens';
import { mountPlayer } from '../../test-support/mountPlayer';
import { stubApi } from '../../test-support/stubApi';
import { stubDeckHub } from '../../test-support/stubDeckHub';
import { stubQaControlApi } from '../../test-support/stubQaControlApi';
import { JoinProvider } from '../JoinContext';
import { PollScreenFixture } from '../PollScreenFixture';
import { SlideRenderer } from '../SlideRenderer';
import type { SlideDeck, Slots } from '../slots';

// The big screen's own words with the speaker reading Thai or Japanese (D14, D23): the question card, the Q&A, poll and
// word-cloud slides, the join slide and bar, and the chrome around a slide. The words follow the speaker's language
// through ScreenLanguage, whatever the guest's.
test.use({ viewport: { width: 1920, height: 1080 } });

const SPEAKERS = ['th', 'ja'] as const;
type Speaker = (typeof SPEAKERS)[number];
const NAME: Record<Speaker, string> = { th: 'Thai', ja: 'Japanese' };
const wordsOf = (lang: string) => createI18n(uiLanguageOf(lang)).t;

const notLive = { ...deckPlay.join, live: false };
const live = { ...deckPlay.join, live: true };

function deckIn(look = lookViewOf('talk', 'cobalt')): SlideDeck {
  return { title: 'Ship smaller', author: 'Sam Rivera', parts: [], look, deepDives: [] };
}

const question = (number: number, overrides: Partial<QaQuestion> = {}): QaQuestion => ({
  number,
  text: `Question number ${number}?`,
  name: null,
  age: '1 min',
  fromLanguage: null,
  translation: 'none',
  state: 'open',
  hidden: false,
  onScreen: false,
  votes: 1,
  ...overrides,
});

function viewOf(questions: QaQuestion[], overrides: Partial<QaControlView> = {}): QaControlView {
  const open = questions.filter((q) => q.state === 'open' && !q.hidden).length;
  return qaControlView('live', {
    questions,
    onScreen: questions.find((q) => q.onScreen)?.number ?? null,
    counts: { open, waiting: 0, answered: 0, hidden: 0 },
    ...overrides,
  });
}

const closedView = () =>
  viewOf([], { settings: { ...qaControlView('live').settings, questions: 'closed' } });

const five = () => Array.from({ length: 7 }, (_, i) => question(i + 1, { votes: 7 - i }));

function qaSlide(language: string, control: QaControlView | null, join = notLive) {
  return (
    <ScreenLanguage language={language}>
      <JoinProvider deckId={deckPlay.id} join={join} owner={false}>
        <QaScreenFixture control={control}>
          <SlideRenderer
            slide={{ number: 6, layout: 'qa', part: null, deepDive: false, slots: {} }}
            deck={deckIn()}
            total={6}
            step={0}
          />
        </QaScreenFixture>
      </JoinProvider>
    </ScreenLanguage>
  );
}

function pollSlide(language: string, control: PollControlView | null, join = notLive) {
  return (
    <ScreenLanguage language={language}>
      <JoinProvider deckId={deckPlay.id} join={join} owner={false}>
        <PollScreenFixture control={control}>
          <SlideRenderer
            slide={{
              number: 4,
              layout: 'poll',
              part: null,
              deepDive: false,
              slots: LAYOUT_SLOTS.poll,
            }}
            deck={deckIn()}
            total={6}
            step={0}
          />
        </PollScreenFixture>
      </JoinProvider>
    </ScreenLanguage>
  );
}

const joinSlide = (language: string, slots: Slots['join'] = {}, join = live) => (
  <ScreenLanguage language={language}>
    <JoinProvider deckId={deckPlay.id} join={join} owner={false}>
      <SlideRenderer
        slide={{ number: 1, layout: 'join', part: null, deepDive: false, slots }}
        deck={deckIn()}
        total={1}
        step={0}
      />
    </JoinProvider>
  </ScreenLanguage>
);

// A bullets slide with the join bar on, a deep-dive mark and a draft deck's footer chip.
const chromeSlide = (language: string) => (
  <ScreenLanguage language={language}>
    <JoinProvider deckId={deckPlay.id} join={live} owner={false}>
      <SlideRenderer
        slide={{
          number: 2,
          layout: 'bullets',
          part: null,
          deepDive: true,
          slots: LAYOUT_SLOTS.bullets,
        }}
        deck={deckIn({ ...lookViewOf('talk', 'cobalt', { draft: true }), joinBar: true })}
        total={4}
        step={0}
      />
    </JoinProvider>
  </ScreenLanguage>
);

const titleStamp = (language: string) => (
  <ScreenLanguage language={language}>
    <JoinProvider deckId={deckPlay.id} join={notLive} owner={false}>
      <SlideRenderer
        slide={{
          number: 1,
          layout: 'title',
          part: null,
          deepDive: false,
          slots: LAYOUT_SLOTS.title,
        }}
        deck={deckIn(lookViewOf('talk', 'cobalt', { draft: true }))}
        total={4}
        step={0}
      />
    </JoinProvider>
  </ScreenLanguage>
);

const CLOUD_SLIDE = 2;
const ROUND = '6e2f9a14-3c7b-4d58-a1e0-9b4c7d2f5a63';
const cloudSlide = {
  ...deckPlay.slides[CLOUD_SLIDE - 1],
  layout: 'word-cloud',
  steps: 0,
  slots: structuredClone(LAYOUT_SLOTS['word-cloud']),
} as DeckPlaySlide;
const WORDS = ['Calm', 'Busy', 'Focused', 'Tired', 'Proud', 'Rushed', 'Steady'].map(
  (text, index) => ({ number: index + 1, text, count: 7 - index, hidden: false }),
);
const cloudControl: OpenResponseControlView = {
  kind: 'word-cloud',
  phase: 'open',
  round: ROUND,
  number: 1,
  revision: 5,
  results: 'live',
  opens: 'arrival',
  revealed: true,
  guests: 7,
  entries: WORDS,
};

async function stubCloud(page: Page) {
  await stubDeckHub(page, { audience: { state: guestView('live').state } });
  await page.route('**/api/decks/*/live', (route) =>
    route.fulfill({
      json: {
        sessionId: 'session-1',
        code: live.code,
        codeLabel: live.codeLabel,
        joinUrl: live.joinUrl,
        hostLabel: live.hostLabel,
        live: true,
        joinedCount: 3,
        joinBar: false,
        readingIn: null,
      },
    }),
  );
  await page.route('**/api/decks/*/slides/*/response', (route) =>
    route.fulfill({ json: cloudControl }),
  );
}

const cloudScreen = (language: string) => (
  <ScreenLanguage language={language}>
    <JoinProvider deckId={deckPlay.id} join={live} owner>
      <OpenResponseScreenLive deckId={deckPlay.id} owner>
        <SlideRenderer slide={cloudSlide} deck={deckIn()} total={6} step={0} />
      </OpenResponseScreenLive>
    </JoinProvider>
  </ScreenLanguage>
);

async function cardPlayer(
  mount: Parameters<typeof mountPlayer>[0],
  page: Page,
  language: string,
  control: QaControlView,
) {
  await page.evaluate((hash) => window.history.replaceState(null, '', hash), '#1');
  await mountPlayer(
    mount,
    page,
    <ScreenLanguage language={language}>
      <QaScreenFixture control={control}>
        <Player deck={deckPlayWithQa()} />
      </QaScreenFixture>
    </ScreenLanguage>,
  );
  await expect(page.getByTestId('slide-1')).toBeVisible();
}

type Mount = Parameters<typeof mountPlayer>[0];

// The whole Q&A slide through QaScreenLive, the control view naming the speaker's language.
async function mountLive(mount: Mount, page: Page, speaker: string) {
  const hub = await stubDeckHub(page, { audience: { state: guestView('live').state } });
  await page.route('**/api/decks/*/live', (route) =>
    route.fulfill({
      json: {
        sessionId: 'session-1',
        code: live.code,
        codeLabel: live.codeLabel,
        joinUrl: live.joinUrl,
        hostLabel: live.hostLabel,
        live: true,
        joinedCount: 41,
        joinBar: false,
        readingIn: null,
      },
    }),
  );
  await stubQaControlApi(page, deckPlay.id, {
    control: qaControlView('live', { speakerLanguage: speaker }),
  });
  await mount(
    <JoinProvider deckId={deckPlay.id} join={live} owner>
      <QaScreenLive deckId={deckPlay.id} owner>
        <SlideRenderer
          slide={{ number: QA_SLIDE_NUMBER, layout: 'qa', part: null, deepDive: false, slots: {} }}
          deck={deckIn()}
          total={6}
          step={0}
        />
      </QaScreenLive>
    </JoinProvider>,
  );
  await expect.poll(() => hub.watches.length).toBeGreaterThanOrEqual(1);
}

// The slide's own boxes hold their words: no element on the slide is cut off or overflows the frame.
async function overflowing(page: Page) {
  return page.getByTestId('slide-frame').evaluate((frame) => {
    const box = frame.getBoundingClientRect();
    const out: string[] = [];
    for (const el of frame.querySelectorAll<HTMLElement>('[data-testid]')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > box.right + 1 || r.bottom > box.bottom + 1) out.push(el.dataset.testid ?? '');
    }
    return out;
  });
}

for (const speaker of SPEAKERS) {
  const Name = NAME[speaker];
  const words = wordsOf(speaker);

  test(`ScreenWords_WhenTheSpeakerReads${Name}_ShouldShowTheScreensWordsIn${Name}`, async ({
    mount,
    page,
  }) => {
    await mount(qaSlide(speaker, viewOf(five()), live));
    await expect(page.getByTestId(QA.kicker)).toHaveText(words('Q&A'));
    await expect(page.getByTestId(QA.title)).toHaveText(words('Questions from the room'));
    await expect(page.getByTestId(QA.footerNote)).toHaveText(
      words('Top 5 of {total}, by upvotes', { total: 7 }),
    );
    await expect(page.getByTestId(QA.phase)).toHaveText(words('Open', { context: 'state' }));
    expect(await overflowing(page)).toEqual([]);
  });

  test(`ScreenWords_WhenQaSlideStatesRead${Name}_ShouldWordEveryNoteIn${Name}`, async ({
    mount,
    page,
  }) => {
    const component = await mount(qaSlide(speaker, viewOf([]), live));
    await expect(page.getByTestId(QA.empty)).toContainText(words('No questions yet'));
    await component.update(qaSlide(speaker, closedView(), live));
    await expect(page.getByTestId(QA.closed)).toContainText(words('Questions are closed'));
    await component.update(qaSlide(speaker, viewOf([question(1, { onScreen: true })]), live));
    await expect(page.getByTestId(QA.oneUpName)).toHaveText(words('Anonymous'));
    await component.update(qaSlide(speaker, null, notLive));
    await expect(page.getByTestId(QA.notLivePill)).toHaveText(words('Not live'));
  });

  test(`ScreenWords_WhenThePollReads${Name}_ShouldShowThePollsWordsIn${Name}`, async ({
    mount,
    page,
  }) => {
    await mount(
      pollSlide(
        speaker,
        pollControlView('open', { roomSeesCounts: true, answered: 38, counts: [7, 17, 10, 4] }),
        live,
      ),
    );
    await expect(page.getByTestId(POLL.state)).toHaveText(words('Open', { context: 'state' }));
    await expect(page.getByTestId(POLL.kind)).toHaveText(words('Poll · Pick one'));
    expect(await overflowing(page)).toEqual([]);
  });

  test(`ScreenWords_WhenTheJoinSlideReads${Name}_ShouldShowTheKickerIn${Name}`, async ({
    mount,
    page,
  }) => {
    await mount(joinSlide(speaker));
    await expect(page.getByTestId('join-kicker')).toHaveText(words('Join on your phone'));
    await expect(page.getByTestId('join-code')).toHaveText(live.codeLabel);
    expect(await overflowing(page)).toEqual([]);
  });

  test(`ScreenWords_WhenTheChromeReads${Name}_ShouldShowDeepDiveAndDraftIn${Name}`, async ({
    mount,
    page,
  }) => {
    await mount(chromeSlide(speaker));
    await expect(page.getByTestId('deep-dive-pill')).toHaveText(words('Deep dive'));
    await expect(page.getByTestId('draft-chip')).toHaveText(words('Draft', { context: 'stamp' }));
    expect(await overflowing(page)).toEqual([]);
  });

  test(`ScreenWords_WhenTheCardReads${Name}_ShouldShowTheLabelIn${Name}`, async ({
    mount,
    page,
  }) => {
    await stubApi(page, {});
    await cardPlayer(mount, page, speaker, qaControlView('live'));
    await expect(page.getByTestId(CARD.label)).toHaveText(words('Question from the room'));
    await expect(page.getByTestId(CARD.name)).toHaveText(words('Anonymous'));
  });

  const shot = (
    name: string,
    node: () => JSX.Element,
    target = 'slide-frame',
    before?: (page: Page) => Promise<void>,
  ) =>
    test(`screenshot: ScreenWords_When${name}In${Name}_ShouldMatchScreenshot`, async ({
      mount,
      page,
    }) => {
      await stubApi(page, {});
      await before?.(page);
      await mount(node());
      await expect(page.getByTestId(target)).toBeVisible();
      await expect(page.getByTestId('slide-frame')).toHaveScreenshot(
        `screen-words-${name.toLowerCase()}-${speaker}.png`,
      );
    });

  test(`screenshot: ScreenWords_WhenCardIn${Name}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await stubApi(page, {});
    await cardPlayer(mount, page, speaker, qaControlView('live'));
    await expect(page.getByTestId(CARD.card)).toBeVisible();
    await expect(page).toHaveScreenshot(`screen-words-card-${speaker}.png`);
  });

  shot('QaSlide', () => qaSlide(speaker, viewOf(five()), live), QA.rows);
  shot(
    'QaSlideOneUp',
    () => qaSlide(speaker, viewOf([question(1, { onScreen: true }), question(2)]), live),
    QA.oneUp,
  );
  shot('QaSlideEmpty', () => qaSlide(speaker, viewOf([]), live), QA.empty);
  shot('QaSlideNotLive', () => qaSlide(speaker, viewOf(five()), notLive), QA.slide);
  shot('QaSlideClosed', () => qaSlide(speaker, closedView(), live), QA.closed);
  shot('QaSlideNoLiveData', () => qaSlide(speaker, null, notLive), QA.slide);
  shot(
    'PollSlide',
    () =>
      pollSlide(
        speaker,
        pollControlView('open', { roomSeesCounts: true, answered: 38, counts: [7, 17, 10, 4] }),
        live,
      ),
    POLL.rows,
  );
  shot('PollSlideHidden', () => pollSlide(speaker, pollControlView('open'), live), POLL.rows);
  shot('JoinSlide', () => joinSlide(speaker), 'layout-join');
  shot('JoinSlideNotLive', () => joinSlide(speaker, {}, notLive), 'layout-join');
  shot('Chrome', () => chromeSlide(speaker));
  shot('DraftStamp', () => titleStamp(speaker));

  test(`screenshot: ScreenWords_WhenWordCloudIn${Name}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await stubCloud(page);
    await mount(cloudScreen(speaker));
    await expect(page.getByTestId('word-cloud-word-0')).toBeVisible();
    await expect(page.getByTestId('slide-frame')).toHaveScreenshot(
      `screen-words-cloud-${speaker}.png`,
    );
  });

  test(`screenshot: ScreenWords_WhenQaScreenLiveReads${Name}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountLive(mount, page, speaker);
    await expect(page.getByTestId(QA.kicker)).toHaveText(words('Q&A'));
    await expect(page.getByTestId('slide-frame')).toHaveScreenshot(
      `screen-words-live-${speaker}.png`,
    );
  });

  // Every screen state the screenshots show, each fit and template checked in this speaker's language (Do 3).
  const STATES: Record<string, (mount: Mount, page: Page) => Promise<void>> = {
    Card: async (mount, page) => {
      await stubApi(page, {});
      await cardPlayer(mount, page, speaker, qaControlView('live'));
      await expect(page.getByTestId(CARD.card)).toBeVisible();
    },
    QaSlide: async (mount) => void (await mount(qaSlide(speaker, viewOf(five()), live))),
    QaSlideOneUp: async (mount) =>
      void (await mount(
        qaSlide(speaker, viewOf([question(1, { onScreen: true }), question(2)]), live),
      )),
    QaSlideEmpty: async (mount) => void (await mount(qaSlide(speaker, viewOf([]), live))),
    QaSlideNotLive: async (mount) => void (await mount(qaSlide(speaker, viewOf(five()), notLive))),
    QaSlideClosed: async (mount) => void (await mount(qaSlide(speaker, closedView(), live))),
    QaSlideNoLiveData: async (mount) => void (await mount(qaSlide(speaker, null, notLive))),
    PollSlide: async (mount) =>
      void (await mount(
        pollSlide(
          speaker,
          pollControlView('open', { roomSeesCounts: true, answered: 38, counts: [7, 17, 10, 4] }),
          live,
        ),
      )),
    PollSlideHidden: async (mount) =>
      void (await mount(pollSlide(speaker, pollControlView('open'), live))),
    JoinSlide: async (mount) => void (await mount(joinSlide(speaker))),
    JoinSlideNotLive: async (mount) => void (await mount(joinSlide(speaker, {}, notLive))),
    Chrome: async (mount) => void (await mount(chromeSlide(speaker))),
    DraftStamp: async (mount) => void (await mount(titleStamp(speaker))),
    WordCloud: async (mount, page) => {
      await stubCloud(page);
      await mount(cloudScreen(speaker));
      await expect(page.getByTestId('word-cloud-word-0')).toBeVisible();
    },
    QaScreenLive: async (mount, page) => {
      await mountLive(mount, page, speaker);
      await expect(page.getByTestId(QA.kicker)).toHaveText(words('Q&A'));
    },
  };
  for (const [state, show] of Object.entries(STATES)) {
    test(`ScreenWords_When${state}Reads${Name}_ShouldFitEveryBox`, async ({ mount, page }) => {
      await show(mount, page);
      await expect(page.getByTestId('slide-frame').first()).toBeVisible();
      await expectNoCrampedScreenBoxes(page);
    });
    test(`ScreenWords_When${state}Reads${Name}_ShouldShowNoTemplateText`, async ({
      mount,
      page,
    }) => {
      await show(mount, page);
      await expect(page.getByTestId('slide-frame').first()).toBeVisible();
      await expectNoTemplateWords(page);
    });
  }
}

test('ScreenWords_WhenTheGuestReadsJapaneseAndTheSpeakerThai_ShouldKeepTheScreenInThai', async ({
  mount,
  page,
}) => {
  await mount(qaSlide('th', viewOf(five()), live), { hooksConfig: { lang: 'ja' } });
  const th = wordsOf('th');
  await expect(page.getByTestId(QA.kicker)).toHaveText(th('Q&A'));
  await expect(page.getByTestId(QA.title)).toHaveText(th('Questions from the room'));
  await expect(page.getByTestId(QA.title)).not.toHaveText(wordsOf('ja')('Questions from the room'));
});
