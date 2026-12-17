import { test, expect } from '@playwright/experimental-ct-react';
import { CAPTIONS_TEST_IDS as IDS } from '../../captions/testIds';
import type { CaptionFeed } from '../../captions/captionFeed';
import { captionLine, captionsState } from '../../test-support/fixtures/captions';
import { deckPlay } from '../../test-support/fixtures/screens';
import { mountPlayer } from '../../test-support/mountPlayer';
import { stubApi } from '../../test-support/stubApi';
import { JoinProvider } from '../../slides/JoinContext';
import type { DeckPlayView } from '../../api/types';
import type { Page } from 'playwright/test';
import { Player } from '../Player';
import { ScreenCaptionsFixture } from './ScreenCaptionsFixture';

// The captions bar over the big screen (SW-884 D18, D31), through the fixture provider.
test.use({ viewport: { width: 1920, height: 1080 } });

test.beforeEach(async ({ page }) => {
  await stubApi(page, {});
});

const live = captionsState('pausedLeftApp', { state: 'live', pausedBy: null, speakerName: 'Sam' });
const feedOf = (state: CaptionFeed['state']): CaptionFeed => ({
  state,
  lines: [
    captionLine('finalTranslated', { seq: 1, lang: 'en', from: 'en', text: 'Welcome, everyone.' }),
    captionLine('finalTranslated', { seq: 2, lang: 'en', from: 'en', text: 'Let us begin.' }),
  ],
  partial: null,
});

const deckWith = (captions: boolean, joinBar = false): DeckPlayView => ({
  ...deckPlay,
  look: { ...deckPlay.look, captions, joinBar },
});

const screen = (deck: DeckPlayView, feed: CaptionFeed | null) => (
  <JoinProvider deckId={deck.id} join={{ ...deck.join, live: true }} owner={false}>
    <ScreenCaptionsFixture feed={feed}>
      <Player deck={deck} />
    </ScreenCaptionsFixture>
  </JoinProvider>
);

test('CaptionsLayer_WhenLookCaptionsOn_ShouldShowHeardFinals', async ({ mount, page }) => {
  await mountPlayer(mount, page, screen(deckWith(true), feedOf(live)));

  await expect(page.getByTestId(IDS.screenBar)).toBeVisible();
  await expect(page.getByTestId(IDS.screenLine)).toHaveText([
    'Welcome, everyone.',
    'Let us begin.',
  ]);
});

test('CaptionsLayer_WhenScreenShowsThai_ShouldMarkEachSegmentWithItsLanguage', async ({
  mount,
  page,
}) => {
  // A real Thai phrase repeated, so it certainly wraps over more than one row whatever the font.
  const phrase = captionLine('finalTranslated').text;
  const thai: CaptionFeed = {
    state: live,
    lines: [
      captionLine('finalTranslated', {
        seq: 1,
        lang: 'th',
        from: 'en',
        text: Array.from({ length: 8 }, () => phrase).join(' '),
      }),
    ],
    partial: null,
  };
  await mountPlayer(mount, page, screen(deckWith(true), thai));

  await expect.poll(() => page.getByTestId(IDS.screenLine).count()).toBeGreaterThan(1);
  const langs = await page
    .getByTestId(IDS.screenLine)
    .evaluateAll((all) => all.map((segment) => segment.getAttribute('lang')));
  expect(langs.every((lang) => lang === 'th')).toBe(true);
});

test('CaptionsLayer_WhenALineIsBeingSpoken_ShouldShowItAfterTheFinals', async ({ mount, page }) => {
  const partial = captionLine('partial', { seq: 3, lang: 'en', from: 'en', text: 'And now the' });
  await mountPlayer(mount, page, screen(deckWith(true), { ...feedOf(live), partial }));

  await expect(page.getByTestId(IDS.screenLine)).toHaveText([
    'Welcome, everyone.',
    'Let us begin.',
  ]);
  await expect(page.getByTestId(IDS.screenPartial)).toHaveText('And now the');
  await expect(page.getByTestId(IDS.screenPartial)).toHaveAttribute('lang', 'en');
});

const sentence = (seq: number) =>
  captionLine('finalTranslated', {
    seq,
    lang: 'en',
    from: 'en',
    text: `Sentence ${seq} is long enough to take most of a row of the captions box on the big screen.`,
  });

const feedOfFinals = (count: number, partial: CaptionFeed['partial'] = null): CaptionFeed => ({
  state: live,
  // The feed holds the last two finals; the rows keep the rest of the run themselves.
  lines: Array.from({ length: count }, (_, index) => sentence(index + 1)).slice(-2),
  partial,
});

// D16: a final can span two rows, so these read the rows, not one final as one element.
const rowsOf = (page: Page) => page.getByTestId(IDS.screenRow);
const rowTexts = (page: Page) =>
  rowsOf(page).evaluateAll((all) => all.map((row) => row.textContent));
// The slots and phases of the two rows being shown (the rows that rolled off are not in slots 0 and 1).
const liveRows = (page: Page) =>
  rowsOf(page).evaluateAll((all) =>
    all.filter((row) => ['0', '1'].includes(row.dataset.slot ?? '')).map((row) => row.dataset),
  );
const liveSlots = async (page: Page) => (await liveRows(page)).map((row) => row.slot);
const livePhases = async (page: Page) => (await liveRows(page)).map((row) => row.phase);
// The clock starts at 1000 ms: the engine and its fade timers run on it.
async function startClock(page: Page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

test('CaptionsLayer_WhenWordsArrive_ShouldShowTwoLeftAlignedRowsInTheFixedBox', async ({
  mount,
  page,
}) => {
  // Several long finals, so the words certainly need two rows whatever the font's width.
  await mountPlayer(mount, page, screen(deckWith(true), feedOfFinals(2)));
  await expect.poll(() => liveSlots(page)).toEqual(['0', '1']);
  await expect(rowsOf(page).and(page.locator('[data-slot="0"]'))).toHaveCount(1);
  await expect(rowsOf(page).and(page.locator('[data-slot="1"]'))).toHaveCount(1);

  const bar = (await page.getByTestId(IDS.screenBar).boundingBox())!;
  const top = (await page
    .locator(
      '[data-testid="' + IDS.screenRow + '"][data-slot="0"] [data-testid="' + IDS.screenLine + '"]',
    )
    .first()
    .boundingBox())!;
  const second = (await page
    .locator(
      '[data-testid="' + IDS.screenRow + '"][data-slot="1"] [data-testid="' + IDS.screenLine + '"]',
    )
    .first()
    .boundingBox())!;
  const row = (await rowsOf(page).first().boundingBox())!;
  // Left-aligned: both rows start at the same x, at the box's padding. The box is two rows plus its padding, whatever the canvas scale.
  const scale = row.height / 55;
  expect(Math.abs(top.x - second.x)).toBeLessThan(1);
  expect(top.x - bar.x).toBeLessThan(40 * scale);
  expect(bar.height).toBeCloseTo((55 * 2 + 32) * scale, 0);
});

test('CaptionsLayer_WhenAThirdRowIsNeeded_ShouldRollUpAndKeepTheBoxInPlace', async ({
  mount,
  page,
}) => {
  const deck = deckWith(true);
  const player = await mountPlayer(mount, page, screen(deck, feedOfFinals(2)));
  const bar = page.getByTestId(IDS.screenBar);
  await expect(rowsOf(page)).not.toHaveCount(0);
  const boxBefore = await bar.boundingBox();

  for (let count = 3; count <= 6; count += 1) {
    await player.update(screen(deck, feedOfFinals(count)));
    await expect(page.getByTestId(IDS.screenBar)).toContainText(`Sentence ${count} `);
  }

  // The older rows have rolled up and off; the live rows are slots 0 and 1; the box never moved.
  await expect.poll(() => liveSlots(page)).toEqual(['0', '1']);
  await expect(rowsOf(page).filter({ hasText: 'Sentence 3 ' })).toHaveCount(0);
  expect(await bar.boundingBox()).toEqual(boxBefore);
});

test('CaptionsLayer_WhenAFinalIsShorterThanItsPartial_ShouldNotMoveTheTextDown', async ({
  mount,
  page,
}) => {
  const deck = deckWith(true);
  const long = captionLine('partial', {
    seq: 2,
    lang: 'en',
    from: 'en',
    text: 'A partial that runs on and on over two rows of the box before the final comes in a lot shorter than it was.',
  });
  const first = captionLine('finalTranslated', {
    seq: 1,
    lang: 'en',
    from: 'en',
    text: 'Welcome.',
  });
  const player = await mountPlayer(
    mount,
    page,
    screen(deck, { state: live, lines: [first], partial: long }),
  );
  await expect(page.getByTestId(IDS.screenBar)).toContainText('shorter than it was.');
  const rowsBefore = await rowsOf(page).count();
  const bar = await page.getByTestId(IDS.screenBar).boundingBox();
  const firstRow = await rowsOf(page).first().boundingBox();

  await player.update(
    screen(deck, {
      state: live,
      lines: [first, { ...sentence(2), text: 'Short.' }],
      partial: null,
    }),
  );
  await expect(page.getByTestId(IDS.screenPartial)).toHaveCount(0);

  // The row being written is shorter now, and nothing moved down.
  expect(await rowsOf(page).count()).toBeLessThanOrEqual(rowsBefore);
  expect(await rowsOf(page).first().boundingBox()).toEqual(firstRow);
  expect(await page.getByTestId(IDS.screenBar).boundingBox()).toEqual(bar);
});

test('CaptionsLayer_WhenSilent_ShouldFadeTheTopRowThenTheOtherThenTheBox', async ({
  mount,
  page,
}) => {
  await startClock(page);
  const long = captionLine('finalTranslated', {
    seq: 2,
    lang: 'en',
    from: 'en',
    text: 'Sentence two is long enough to take most of a row of the captions box on the big screen today.',
  });
  await mountPlayer(
    mount,
    page,
    screen(deckWith(true), { state: live, lines: [sentence(1), long], partial: null }),
  );
  const bar = page.getByTestId(IDS.screenBar);
  await expect(bar).toHaveAttribute('data-shown', 'true');
  await expect.poll(() => livePhases(page)).toEqual(['shown', 'shown']);

  await page.clock.runFor(4100);
  await expect.poll(() => livePhases(page)).toEqual(['fading', 'shown']);

  await page.clock.runFor(2100);
  await expect.poll(async () => (await livePhases(page)).includes('shown')).toBe(false);
  await expect(bar).toHaveAttribute('data-shown', 'false');
  // The box stays mounted in the same place.
  await expect(bar).toBeAttached();
});

test('CaptionsLayer_WhenSpeechReturnsAfterAFullFade_ShouldStartOnTheTopRow', async ({
  mount,
  page,
}) => {
  await startClock(page);
  const deck = deckWith(true);
  const player = await mountPlayer(mount, page, screen(deck, feedOf(live)));
  await expect(rowsOf(page)).toHaveCount(1);
  await page.clock.runFor(6200);
  await expect(page.getByTestId(IDS.screenBar)).toHaveAttribute('data-shown', 'false');

  await player.update(
    screen(deck, {
      state: live,
      lines: [
        captionLine('finalTranslated', { seq: 3, lang: 'en', from: 'en', text: 'Back again.' }),
      ],
      partial: null,
    }),
  );

  const top = rowsOf(page).filter({ hasText: 'Back again.' });
  await expect(top).toHaveAttribute('data-slot', '0');
  await expect(top).toHaveAttribute('data-phase', 'shown');
  await expect(page.getByTestId(IDS.screenBar)).toHaveAttribute('data-shown', 'true');
});

test('CaptionsLayer_WhenToggledOffAndOnMidSentence_ShouldStartTheRowsAgainFromTheFinals', async ({
  mount,
  page,
}) => {
  const deck = deckWith(true);
  const partial = captionLine('partial', { seq: 3, lang: 'en', from: 'en', text: 'And now the' });
  const player = await mountPlayer(mount, page, screen(deck, { ...feedOf(live), partial }));
  await expect(page.getByTestId(IDS.screenPartial)).toHaveText('And now the');

  await player.update(screen(deck, { ...feedOf(live), state: { ...live, state: 'off' }, partial }));
  await expect(page.getByTestId(IDS.screenBar)).toHaveCount(0);

  await player.update(screen(deck, feedOf(live)));
  await expect(page.getByTestId(IDS.screenBar)).toBeVisible();
  // The rows are built again from the finals alone: each once, and no stale partial.
  await expect(page.getByTestId(IDS.screenPartial)).toHaveCount(0);
  await expect(page.getByTestId(IDS.screenLine)).toHaveText([
    'Welcome, everyone.',
    'Let us begin.',
  ]);
  expect(await rowTexts(page)).toEqual(['Welcome, everyone. Let us begin.']);
});

test('CaptionsLayer_WhenOnlyALineIsBeingSpoken_ShouldShowIt', async ({ mount, page }) => {
  const partial = captionLine('partial', { seq: 1, lang: 'en', from: 'en', text: 'Welcome' });
  await mountPlayer(mount, page, screen(deckWith(true), { state: live, lines: [], partial }));

  await expect(page.getByTestId(IDS.screenBar)).toBeVisible();
  await expect(page.getByTestId(IDS.screenLine)).toHaveCount(0);
  await expect(page.getByTestId(IDS.screenPartial)).toHaveText('Welcome');
});

test('CaptionsLayer_WhenLookCaptionsOff_ShouldRenderNothing', async ({ mount, page }) => {
  await mountPlayer(mount, page, screen(deckWith(false), feedOf(live)));

  await expect(page.getByTestId(IDS.screenBar)).toHaveCount(0);
});

test('CaptionsLayer_WhenCaptionsNotLive_ShouldRenderNothing', async ({ mount, page }) => {
  await mountPlayer(
    mount,
    page,
    screen(deckWith(true), feedOf({ ...live, state: 'paused', pausedBy: 'leftApp' })),
  );

  await expect(page.getByTestId(IDS.screenBar)).toHaveCount(0);
});

test('CaptionsLayer_WhenNoProvider_ShouldRenderNothing', async ({ mount, page }) => {
  await mountPlayer(mount, page, screen(deckWith(true), null));

  await expect(page.getByTestId(IDS.screenBar)).toHaveCount(0);
});

test('screenshot: big screen with captions and the join bar', async ({ mount, page }) => {
  await mountPlayer(mount, page, screen(deckWith(true, true), feedOf(live)));
  await expect(page.getByTestId(IDS.screenBar)).toBeVisible();
  await expect(page.getByTestId('join-bar').first()).toBeVisible();

  await expect(page.getByTestId('player-canvas')).toHaveScreenshot('captions-and-join-bar.png', {
    maxDiffPixels: 4000,
  });
});

test('screenshot: CaptionsLayer_WhenRolledUp_ShouldMatchScreenshot', async ({ mount, page }) => {
  await startClock(page);
  const deck = deckWith(true, true);
  const player = await mountPlayer(mount, page, screen(deck, feedOfFinals(2)));
  for (let count = 3; count <= 4; count += 1) {
    await player.update(screen(deck, feedOfFinals(count)));
    await expect(page.getByTestId(IDS.screenBar)).toContainText(`Sentence ${count} `);
  }
  await page.clock.runFor(1000);

  await expect(page.getByTestId('player-canvas')).toHaveScreenshot('captions-rolled-up.png', {
    maxDiffPixels: 4000,
  });
});

test('screenshot: CaptionsLayer_WhenTopRowFaded_ShouldMatchScreenshot', async ({ mount, page }) => {
  await startClock(page);
  await mountPlayer(mount, page, screen(deckWith(true, true), feedOfFinals(2)));
  await expect.poll(() => livePhases(page)).toEqual(['shown', 'shown']);
  await page.clock.runFor(5000);
  // The top row has faded and gone; the other row stays in its slot.
  await expect.poll(() => liveSlots(page)).toEqual(['1']);
  await expect.poll(() => livePhases(page)).toEqual(['shown']);

  await expect(page.getByTestId('player-canvas')).toHaveScreenshot('captions-top-row-faded.png', {
    maxDiffPixels: 4000,
  });
});

test('CaptionsLayer_WhenCaptionDebugLinesCarrySource_ShouldShowSourceBesideEachTranslation', async ({
  mount,
  page,
}) => {
  const debug: CaptionFeed = {
    state: live,
    lines: [
      captionLine('finalDebug', { seq: 1 }),
      captionLine('finalDebug', {
        seq: 2,
        source: 'Then the second.',
        text: 'จากนั้นเรื่องที่สอง',
      }),
    ],
    partial: captionLine('partial', { seq: 3, lang: 'th', text: 'แล้ว', source: 'And' }),
  };
  await mountPlayer(mount, page, screen(deckWith(true), debug));

  await expect(page.getByTestId(IDS.screenDebug)).toBeVisible();
  await expect(page.getByTestId(IDS.screenSource)).toHaveText([
    captionLine('finalDebug').source!,
    'Then the second.',
    'And',
  ]);
  await expect(page.getByTestId(IDS.screenLine)).toHaveText([
    captionLine('finalDebug').text,
    'จากนั้นเรื่องที่สอง',
  ]);
  await expect(page.getByTestId(IDS.screenPartial)).toHaveText('แล้ว');
  // The debug partial is the quieter one (its row, not the text, carries the opacity).
  const partialOpacity = await page
    .getByTestId(IDS.screenPartial)
    .evaluate((el) => getComputedStyle(el.parentElement!).opacity);
  expect(partialOpacity).toBe('0.8');
  // Each source sits to the left of its translation, on the same row.
  const source = await page.getByTestId(IDS.screenSource).first().boundingBox();
  const line = await page.getByTestId(IDS.screenLine).first().boundingBox();
  expect(source!.x).toBeLessThan(line!.x);
  expect(Math.abs(source!.y - line!.y)).toBeLessThan(2);
});

test('CaptionsLayer_WhenLinesCarryNoSource_ShouldShowTheRowsNotTheDebugBox', async ({
  mount,
  page,
}) => {
  await mountPlayer(mount, page, screen(deckWith(true), feedOf(live)));

  await expect(page.getByTestId(IDS.screenBar)).toBeVisible();
  await expect(page.getByTestId(IDS.screenDebug)).toHaveCount(0);
  await expect(page.getByTestId(IDS.screenSource)).toHaveCount(0);
});
