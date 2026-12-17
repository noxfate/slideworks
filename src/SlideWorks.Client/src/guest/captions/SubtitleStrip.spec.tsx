import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import { AppRoutes } from '../../AppRoutes';
import { CAPTIONS_TEST_IDS as IDS } from '../../captions/testIds';
import { captionLine, captionsState } from '../../test-support/fixtures/captions';
import { guestView } from '../../test-support/fixtures/guestStates';
import { stubApi } from '../../test-support/stubApi';
import { stubDeckHub } from '../../test-support/stubDeckHub';
import { GUEST_TEST_IDS } from '../testIds';
import { GuestLanguageContext } from '../language/GuestLanguageContext';
import { installAppBridge, sendListenState } from '../../test-support/listen/appBridge';
import { FakeListenProvider } from '../../test-support/listen/fakeListen';
import { SubtitleStrip } from './SubtitleStrip';
import type { CaptionFeed } from '../../captions/captionFeed';
import { GuestFollowingHarness } from '../../test-support/listen/GuestFollowingHarness';
import { createI18n } from '@slideworks/core/i18n';

const view = guestView('live');
const PORTRAIT = { width: 390, height: 844 };
const LIVE = { state: 'live', pausedBy: null } as const;
const AREA_HEIGHT = 42;
// Long enough for two rows at 390 px wide, and one more final rolls the rows up.
const LONG = 'Hard-code the second case, generalise on the third.';
const SHORT = 'First point.';

const area = (page: Page) => page.getByRole('log');
const rows = (page: Page) => page.getByTestId(IDS.guestRow);
const stripHeight = async (page: Page) =>
  (await page.getByTestId(IDS.guestStrip).boundingBox())!.height;

// The page runs on page.clock, so the "You're in" intro and the rows' fade timers are driven by the test (runFor).
const JOINED_MS = 2000;
const clocked = new WeakSet<Page>();

async function openGuest(page: Page, mount: Parameters<Parameters<typeof test>[2]>[0]['mount']) {
  // A remount in the same test reuses the clock the first open installed.
  if (!clocked.has(page)) {
    await page.clock.install({ time: 0 });
    clocked.add(page);
  }
  const hub = await stubDeckHub(page, { audience: { state: view.state } });
  await stubApi(page, { '/api/join/482913': { json: view } });
  const component = await mount(<AppRoutes />, { hooksConfig: { route: '/j/482913' } });
  await expect(page.getByTestId(GUEST_TEST_IDS.joined)).toBeVisible();
  // A network wait, not a timer: the intro's timer starts once the hub answers the join, so wait for that before running the clock past it.
  await expect.poll(() => hub.audienceJoins.length, { timeout: 15_000 }).toBeGreaterThan(0);
  await page.clock.runFor(JOINED_MS + 100);
  await expect(page.getByTestId('guest-slide')).toBeVisible({ timeout: 5_000 });
  return { hub, component };
}

test('SubtitleStrip_WhenThaiGuestGetsTranslatedFinal_ShouldShowTranslatedFromEnglish', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  // The guest is in Thai: only Thai lines reach its feed.
  await page.addInitScript(() => sessionStorage.setItem('sw-guest-language:482913', 'th'));
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(captionLine('finalTranslated'));

  await expect(page.getByTestId(IDS.guestHeader)).toHaveText(
    createI18n('th').t('Subtitles · translated from {language}', { language: 'อังกฤษ' }),
  );
  await expect(page.getByTestId(IDS.guestLine)).toHaveText(captionLine('finalTranslated').text);
  await expect(page.getByTestId(IDS.guestNotTranslated)).toHaveCount(0);
});

test('SubtitleStrip_WhenGuestReadsHeardLanguage_ShouldShowPlainHeaderAndMutedPartial', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(captionLine('partial', { seq: 3 }));

  await expect(page.getByTestId(IDS.guestHeader)).toHaveText('Subtitles');
  await expect(page.getByTestId(IDS.guestPartial)).toHaveText(captionLine('partial').text);
  await expect(page.getByTestId(IDS.guestPartial)).toHaveClass(/text-\(--sw-night-muted\)/);
});

test('SubtitleStrip_WhenNotTranslated_ShouldShowTheTagAfterTheLastWord', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(captionLine('finalNotTranslated', { lang: 'en', text: LONG }));

  const tag = page.getByTestId(IDS.guestNotTranslated);
  await expect(tag).toHaveText('not translated');
  await expect(page.getByTestId(IDS.guestHeader)).toHaveText('Subtitles');
  // The line spans both rows and the tag follows its last word, on the second row.
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).nth(1).getByTestId(IDS.guestNotTranslated)).toHaveCount(1);
  await expect(rows(page).nth(0).getByTestId(IDS.guestNotTranslated)).toHaveCount(0);
  await expect(page.getByTestId(IDS.guestStrip)).toContainText(LONG, { useInnerText: true });
});

test('SubtitleStrip_WhenHidden_ShouldStayHiddenForSession', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  const { hub, component } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(captionLine('finalTranslated', { lang: 'en' }));
  await page.getByTestId(IDS.guestHide).click();

  await expect(page.getByTestId(IDS.guestLine)).toHaveCount(0);
  await expect(page.getByTestId(IDS.guestShow)).toHaveText('Show subtitles');
  expect(await page.evaluate(() => sessionStorage.getItem('sw-guest-captions-hidden:482913'))).toBe(
    '1',
  );

  // Unmount and mount the page again (sessionStorage outlives it): still hidden, and so after a later line.
  await component.unmount();
  await expect(page.getByTestId('guest-slide')).toHaveCount(0);
  const remounted = await openGuest(page, mount);
  remounted.hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  remounted.hub.pushAudienceEvent(captionLine('finalNotTranslated', { lang: 'en' }));
  await expect(page.getByTestId(IDS.guestShow)).toHaveText('Show subtitles');
  await expect(page.getByTestId(IDS.guestLine)).toHaveCount(0);

  await page.getByTestId(IDS.guestShow).click();
  await expect(page.getByTestId(IDS.guestHide)).toHaveText('Hide subtitles');
});

test('SubtitleStrip_WhenReconnecting_ShouldShowTheStatusInTheArea', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('reconnecting'));

  await expect(page.getByTestId(IDS.guestReconnecting)).toHaveText(
    "Sam Lee's phone is reconnecting",
  );
  await expect(area(page).getByTestId(IDS.guestReconnecting)).toBeVisible();
  expect((await area(page).boundingBox())!.height).toBe(AREA_HEIGHT);
});

test('SubtitleStrip_WhenPaused_ShouldSayWhoOrWhyInTheArea', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', { pausedBy: 'speaker' }));
  await expect(area(page).getByTestId(IDS.guestPaused)).toHaveText('Sam Lee paused subtitles');
  expect((await area(page).boundingBox())!.height).toBe(AREA_HEIGHT);

  hub.pushAudienceEvent(captionsState('pausedLeftApp'));
  await expect(page.getByTestId(IDS.guestLeftApp)).toHaveText('Subtitles paused');

  hub.pushAudienceEvent(captionsState('pausedHandedOver'));
  await expect(page.getByTestId(IDS.guestHandedOver)).toHaveText('Subtitles paused');
});

test('SubtitleStrip_WhenStateOff_ShouldShowNothing', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(captionLine('finalTranslated', { lang: 'en' }));
  await expect(page.getByTestId(IDS.guestStrip)).toBeVisible();

  hub.pushAudienceEvent(captionsState('pausedLeftApp', { state: 'off', pausedBy: null }));

  await expect(page.getByTestId(IDS.guestStrip)).toHaveCount(0);
});

test('SubtitleStrip_WhenWordsArrive_ShouldKeepTheStripHeight', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  await expect(area(page)).toBeVisible();
  const empty = await stripHeight(page);
  expect((await area(page).boundingBox())!.height).toBe(AREA_HEIGHT);

  hub.pushAudienceEvent(captionLine('finalNotTranslated', { lang: 'en', seq: 1, text: SHORT }));
  await expect(rows(page)).toHaveCount(1);
  expect(await stripHeight(page)).toBe(empty);

  hub.pushAudienceEvent(captionLine('finalNotTranslated', { lang: 'en', seq: 2, text: LONG }));
  await expect(rows(page)).toHaveCount(2);
  expect(await stripHeight(page)).toBe(empty);

  // A third line rolls the first off: still two rows, same height.
  hub.pushAudienceEvent(captionLine('finalNotTranslated', { lang: 'en', seq: 3, text: SHORT }));
  await expect(rows(page).last()).toContainText(SHORT, { useInnerText: true });
  expect(await stripHeight(page)).toBe(empty);
});

test('SubtitleStrip_WhenSilent_ShouldFadeTheTextAndKeepTheArea', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(captionLine('finalNotTranslated', { lang: 'en', seq: 1, text: SHORT }));
  hub.pushAudienceEvent(captionLine('finalNotTranslated', { lang: 'en', seq: 2, text: LONG }));
  await expect(rows(page).last()).toHaveAttribute('data-phase', 'shown');
  const before = await stripHeight(page);

  await page.clock.runFor(4100);
  await expect(rows(page).first()).toHaveAttribute('data-phase', 'fading');
  await expect(rows(page).last()).toHaveAttribute('data-phase', 'shown');
  await page.clock.runFor(2000);
  await expect(rows(page).last()).toHaveAttribute('data-phase', 'fading');
  // Only the text fades: the strip and its area keep their height (D6), also once the faded rows are gone.
  expect(await stripHeight(page)).toBe(before);
  await page.clock.runFor(1000);
  await expect(rows(page)).toHaveCount(0);
  expect(await stripHeight(page)).toBe(before);
  expect((await area(page).boundingBox())!.height).toBe(AREA_HEIGHT);
});

test('SubtitleStrip_WhenHiddenThenShownMidSentence_ShouldStartTheRowsAgainWithoutDuplicates', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(
    captionLine('finalNotTranslated', { lang: 'en', seq: 1, text: SHORT, translated: true }),
  );
  hub.pushAudienceEvent(captionLine('partial', { seq: 2 }));
  await expect(page.getByTestId(IDS.guestPartial)).toHaveText(captionLine('partial').text);

  await page.getByTestId(IDS.guestHide).click();
  await expect(rows(page)).toHaveCount(0);
  await page.getByTestId(IDS.guestShow).click();

  await expect(page.getByTestId(IDS.guestLine)).toHaveCount(1);
  await expect(page.getByTestId(IDS.guestPartial)).toHaveCount(1);
  await expect(page.getByTestId(IDS.guestStrip)).toContainText(
    `${SHORT} ${captionLine('partial').text}`,
    { useInnerText: true },
  );
});

test('SubtitleStrip_WhenThaiPartialIsRetranslated_ShouldChangeOnlyTheRowBeingWritten', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  await page.addInitScript(() => sessionStorage.setItem('sw-guest-language:482913', 'th'));
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  // One partial long enough to fill the top row and run on to the bottom one.
  const words = (tail: string) =>
    `${Array.from({ length: 6 }, () => 'ขั้นแรก ที่ต้องแบ่ง').join(' ')} ${tail}`;
  hub.pushAudienceEvent(
    captionLine('partial', { seq: 2, lang: 'th', text: words('แล้ว จะทำ ต่อ') }),
  );
  await expect(rows(page)).toHaveCount(2);
  const top = await rows(page).first().innerText();
  const bottom = await rows(page).last().innerText();

  // The next translation of the same partial (about every 1.5 s) words both rows differently: only the bottom changes.
  hub.pushAudienceEvent(
    captionLine('partial', {
      seq: 2,
      lang: 'th',
      text: words('จากนั้น จะทำ ต่อไป').replace(/ขั้นแรก/g, 'ก่อนอื่น'),
    }),
  );
  await expect(rows(page).last()).not.toHaveText(bottom);
  await expect(rows(page)).toHaveCount(2);
  expect(await rows(page).first().innerText()).toBe(top);
});

test('SubtitleStrip_WhenPausedThenLiveAgain_ShouldStartTheRowsAgainWithoutStaleRows', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(
    captionLine('finalNotTranslated', { lang: 'en', seq: 1, text: SHORT, translated: true }),
  );
  await expect(rows(page)).toHaveCount(1);

  hub.pushAudienceEvent(captionsState('reconnecting'));
  await expect(page.getByTestId(IDS.guestReconnecting)).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  await expect(rows(page)).toHaveCount(1);
  await expect(page.getByTestId(IDS.guestLine)).toHaveCount(1);
  await expect(page.getByTestId(IDS.guestLine)).toHaveText(SHORT);
});

test('SubtitleStrip_WhenOnlyThePartialCarriesSource_ShouldShowTheDebugLinesNotRows', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(captionLine('partial', { seq: 2, source: 'So the first thing' }));

  await expect(page.getByTestId(IDS.guestSource)).toHaveText('So the first thing');
  await expect(page.getByTestId(IDS.guestPartial)).toHaveText(captionLine('partial').text);
  await expect(rows(page)).toHaveCount(0);
});

test('SubtitleStrip_WhenRowsShow_ShouldUseTheUprightFont', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(
    captionLine('finalNotTranslated', { lang: 'en', seq: 1, text: SHORT, translated: true }),
  );
  const style = await page.getByTestId(IDS.guestLine).evaluate((el) => ({
    size: getComputedStyle(el).fontSize,
    weight: getComputedStyle(el).fontWeight,
  }));
  expect(style).toEqual({ size: '14.5px', weight: '500' });
});

test('screenshot: SubtitleStrip_WhenLive_ShouldMatchScreenshot', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  // The guest is in Thai: only Thai lines reach its feed.
  await page.addInitScript(() => sessionStorage.setItem('sw-guest-language:482913', 'th'));
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(captionLine('finalTranslated'));
  await expect(page.getByTestId(IDS.guestLine)).toBeVisible();

  await expect(page).toHaveScreenshot('guest-captions-live-390.png');
});

test('screenshot: SubtitleStrip_WhenPaused_ShouldMatchScreenshot', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp'));
  await expect(page.getByTestId(IDS.guestLeftApp)).toBeVisible();

  await expect(page).toHaveScreenshot('guest-captions-paused-390.png');
});

test('screenshot: SubtitleStrip_WhenRolledUp_ShouldMatchScreenshot', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(
    captionLine('finalNotTranslated', { lang: 'en', seq: 1, text: SHORT, translated: true }),
  );
  hub.pushAudienceEvent(
    captionLine('finalNotTranslated', { lang: 'en', seq: 2, text: LONG, translated: true }),
  );
  hub.pushAudienceEvent(captionLine('partial', { seq: 3 }));
  // The partial can wrap onto both rows on a narrower font, so it is one or two segments.
  await expect(page.getByTestId(IDS.guestPartial).last()).toBeVisible();
  await expect(rows(page)).toHaveCount(2);

  await expect(page).toHaveScreenshot('guest-captions-rolled-up-390.png');
});

test('SubtitleStrip_WhenStatusPaused_ShouldMountListeningStrip', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  await installAppBridge(page);
  await mount(
    <GuestLanguageContext value="th">
      <GuestFollowingHarness
        view={view}
        status="live"
        captionsState={captionsState('pausedLeftApp', LIVE)}
        lines={[captionLine('finalTranslated')]}
      />
    </GuestLanguageContext>,
  );
  await expect(page.getByTestId(IDS.guestLine)).toBeVisible();
  // The app says it is paused: the listening strip stands in for the lines (its own content comes with the Listening
  // strip), so the strip stays and no lines are drawn.
  await sendListenState(page, 'paused');
  await expect(page.getByTestId(IDS.guestStrip)).toBeVisible();
  await expect(page.getByTestId(IDS.guestLine)).toHaveCount(0);
});

test('SubtitleStrip_WhenNotListening_ShouldKeepBuiltLines', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  await mount(
    <GuestFollowingHarness
      view={view}
      status="live"
      captionsState={captionsState('pausedLeftApp', LIVE)}
      lines={[captionLine('finalTranslated')]}
    />,
  );
  await expect(page.getByTestId(IDS.guestLine)).toHaveText(captionLine('finalTranslated').text);
  await expect(page.getByTestId(IDS.guestHide)).toBeVisible();
  await expect(page.getByTestId('listen-strip')).toHaveCount(0);
});

test('SubtitleStrip_WhenCaptionDebugLineCarriesSource_ShouldShowSourceBesideTheTranslation', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  await page.addInitScript(() => sessionStorage.setItem('sw-guest-language:482913', 'th'));
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(captionLine('finalDebug'));

  await expect(page.getByTestId(IDS.guestSource)).toHaveText(captionLine('finalDebug').source!);
  await expect(page.getByTestId(IDS.guestLine)).toHaveText(captionLine('finalDebug').text);
  const source = await page.getByTestId(IDS.guestSource).boundingBox();
  const line = await page.getByTestId(IDS.guestLine).boundingBox();
  expect(source!.x).toBeLessThan(line!.x);
  expect(Math.abs(source!.y - line!.y)).toBeLessThan(2);
});

test('SubtitleStrip_WhenLineCarriesNoSource_ShouldShowNoSource', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  await page.addInitScript(() => sessionStorage.setItem('sw-guest-language:482913', 'th'));
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(captionLine('finalTranslated'));

  await expect(page.getByTestId(IDS.guestLine)).toHaveText(captionLine('finalTranslated').text);
  await expect(page.getByTestId(IDS.guestSource)).toHaveCount(0);
});

const translatedFeed = (): CaptionFeed => ({
  state: captionsState('pausedLeftApp', LIVE),
  lines: [captionLine('finalTranslated')],
  partial: null,
});

test('SubtitleStrip_WhenReaderIsJapanese_ShouldNameSourceLanguageInJapanese', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  await mount(
    <FakeListenProvider>
      <SubtitleStrip feed={translatedFeed()} hidden={false} onHide={() => {}} onShow={() => {}} />
    </FakeListenProvider>,
    { hooksConfig: { lang: 'ja' } },
  );
  await expect(page.getByTestId(IDS.guestHeader)).toContainText('英語');
});

test('SubtitleStrip_WhenReaderIsYue_ShouldNameSourceInTraditionalChinese', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  await mount(
    <FakeListenProvider>
      <SubtitleStrip feed={translatedFeed()} hidden={false} onHide={() => {}} onShow={() => {}} />
    </FakeListenProvider>,
    { hooksConfig: { lang: 'yue' } },
  );
  await expect(page.getByTestId(IDS.guestHeader)).toContainText('英文');
});

test('SubtitleStrip_WhenReaderIsPseudoAndLineNotTranslated_ShouldWordTheRowTag', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(PORTRAIT);
  const feed: CaptionFeed = {
    state: captionsState('pausedLeftApp', LIVE),
    lines: [captionLine('finalNotTranslated', { lang: 'en', text: SHORT })],
    partial: null,
  };
  await mount(
    <FakeListenProvider>
      <SubtitleStrip feed={feed} hidden={false} onHide={() => {}} onShow={() => {}} />
    </FakeListenProvider>,
    { hooksConfig: { lang: 'x-pseudo' } },
  );
  const tag = page.getByTestId(IDS.guestNotTranslated);
  await expect(tag).toBeVisible();
  await expect(tag).not.toHaveText('not translated');
});
