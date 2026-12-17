import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import type { CaptionFeed } from '../../captions/captionFeed';
import { captionLine, captionsState } from '../../test-support/fixtures/captions';
import { audienceState } from '../../test-support/fixtures/guestStates';
import { pollActivity } from '../../test-support/fixtures/pollStates';
import { FakeListenProvider } from '../../test-support/listen/fakeListen';
import { ListenSheetHarness } from '../../test-support/listen/ListenSheetHarness';
import { OverlayListenHarness } from '../../test-support/listen/OverlayListenHarness';
import { SafeAreaHarness } from '../../test-support/listen/SafeAreaHarness';
import { SubtitleStrip } from '../captions/SubtitleStrip';
import { createI18n } from '@slideworks/core/i18n';
import { LANGS, LANG_TITLE, expectEveryControlFits } from '../i18nFit';
import { expectNoTemplateWords } from '../i18nFitBoxes';
import { CaptionsMenu } from './CaptionsMenu';
import { ListeningRail } from './ListeningRail';
import { ListeningStrip } from './ListeningStrip';
import { PollChip } from './PollChip';
import { ResumeBanner } from './ResumeBanner';
import { LISTEN_TEST_IDS as IDS } from './testIds';
import type { ListenControl, WebVoice } from './types';

const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };
const LIVE = { state: 'live', pausedBy: null } as const;
const voices: WebVoice[] = [
  { id: 'kanya', name: 'Kanya', lang: 'th-TH', local: true },
  { id: 'narin', name: 'Narin', lang: 'th-TH', local: true },
];
// The guest reads Thai captions: content in the reader's language, not our words.
const THAI = 'ขั้นแรกที่ต้องแบ่งคือการกระทำของผู้ใช้ ไม่ใช่เลเยอร์';
const line = (seq: number, text: string) => captionLine('finalTranslated', { seq, text });
const feedOf = (...lines: ReturnType<typeof line>[]): CaptionFeed => ({
  state: captionsState('pausedLeftApp', LIVE),
  lines,
  partial: null,
});
const READING: Partial<ListenControl> = { shown: true, language: 'th', speakerName: 'Sam Rivera' };

async function everyWordFits(page: Page) {
  await expectEveryControlFits(page);
  await expectNoTemplateWords(page);
}

const withPoll = (
  <PollChip
    state={audienceState({
      activity: pollActivity('open'),
      room: { ...audienceState().room!, questions: 'closed' as const },
    })}
  />
);

const rail = (
  <SafeAreaHarness left={47} right={0}>
    <FakeListenProvider
      overrides={{ ...READING, status: 'listening', skipped: 2, skippedAt: null }}
    >
      <ListeningRail />
    </FakeListenProvider>
  </SafeAreaHarness>
);

const strip = (status: ListenControl['status']) => (
  <FakeListenProvider overrides={{ ...READING, status, readingSeq: 1, nextSeq: 2 }}>
    <div className="w-[366px] bg-(--sw-night) p-3">
      <ListeningStrip feed={feedOf(line(1, THAI), line(2, THAI))} />
    </div>
  </FakeListenProvider>
);

for (const lang of LANGS) {
  const L = LANG_TITLE[lang];
  const hooks = { hooksConfig: { lang } };

  test.describe(lang, () => {
    test(`Listen_WhenReadIn${L}_ShouldFitEveryButtonAndChip`, async ({ mount, page }) => {
      await page.setViewportSize(PORTRAIT);
      await mount(<ListenSheetHarness language="th" voices={voices} />, hooks);
      await expect(page.getByTestId(IDS.sheet)).toBeVisible();
      await expectEveryControlFits(page);
    });

    test(`Listen_WhenReadIn${L}_ShouldShowNoTemplateText`, async ({ mount, page }) => {
      await page.setViewportSize(PORTRAIT);
      await mount(<ListenSheetHarness language="th" voices={voices} />, hooks);
      await expect(page.getByTestId(IDS.sheet)).toBeVisible();
      await expectNoTemplateWords(page);
    });

    test(`screenshot: Listen_WhenButtonIdleIn${L}_ShouldMatchScreenshot`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize(PORTRAIT);
      await mount(
        <FakeListenProvider overrides={{ ...READING, status: 'off' }}>
          <div className="w-[366px] bg-(--sw-night) p-3">
            <SubtitleStrip
              feed={feedOf(line(1, THAI))}
              hidden={false}
              onHide={() => undefined}
              onShow={() => undefined}
            />
          </div>
        </FakeListenProvider>,
        hooks,
      );
      await expect(page.getByTestId(IDS.listenButton)).toBeVisible();
      await everyWordFits(page);
      await expect(page.getByTestId(IDS.listenButton)).toHaveScreenshot(
        `listen-button-idle-${lang}.png`,
      );
    });

    test(`screenshot: Listen_WhenSheetOpenIn${L}_ShouldMatchScreenshot`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize(PORTRAIT);
      await mount(<ListenSheetHarness language="th" voices={voices} />, hooks);
      await expect(page.getByTestId(IDS.speed).first()).toBeVisible();
      await everyWordFits(page);
      await expect(page).toHaveScreenshot(`listen-sheet-open-${lang}.png`);
    });

    test(`screenshot: Listen_WhenStripPlayingIn${L}_ShouldMatchScreenshot`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize(PORTRAIT);
      await mount(strip('listening'), hooks);
      await expect(page.getByTestId(IDS.stripHeader)).toBeVisible();
      await everyWordFits(page);
      await expect(page.getByTestId(IDS.strip)).toHaveScreenshot(
        `listen-strip-playing-${lang}.png`,
      );
    });

    test(`screenshot: Listen_WhenStripPausedIn${L}_ShouldMatchScreenshot`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize(PORTRAIT);
      await mount(strip('pausedHeadphones'), hooks);
      await expect(page.getByTestId(IDS.resume)).toBeVisible();
      await everyWordFits(page);
      await expect(page.getByTestId(IDS.strip)).toHaveScreenshot(`listen-strip-paused-${lang}.png`);
    });

    test(`screenshot: Listen_WhenRailIn${L}_ShouldMatchScreenshot`, async ({ mount, page }) => {
      await page.setViewportSize(LANDSCAPE);
      await mount(rail, hooks);
      await expect(page.getByTestId(IDS.rail)).toBeVisible();
      await everyWordFits(page);
      await expect(page).toHaveScreenshot(`listen-rail-${lang}.png`);
    });

    test(`screenshot: Listen_WhenResumeBannerIn${L}_ShouldMatchScreenshot`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize(PORTRAIT);
      await mount(
        <FakeListenProvider overrides={{ ...READING, status: 'resumable' }}>
          <ResumeBanner />
        </FakeListenProvider>,
        hooks,
      );
      await expect(page.getByTestId(IDS.resumeBanner)).toBeVisible();
      await everyWordFits(page);
      await expect(page.getByTestId(IDS.resumeBanner)).toHaveScreenshot(
        `listen-resume-banner-${lang}.png`,
      );
    });

    test(`screenshot: Listen_WhenOverlayButtonIn${L}_ShouldMatchScreenshot`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize(LANDSCAPE);
      await mount(<OverlayListenHarness />, hooks);
      await expect(page.getByTestId(IDS.overlayListen)).toBeVisible();
      await everyWordFits(page);
      await expect(page.getByTestId(IDS.overlayListen)).toHaveScreenshot(
        `listen-overlay-button-${lang}.png`,
      );
    });

    test(`screenshot: Listen_WhenCaptionsMenuOpenIn${L}_ShouldMatchScreenshot`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize(LANDSCAPE);
      await mount(
        <FakeListenProvider overrides={{ ...READING, status: 'listening' }}>
          <CaptionsMenu />
        </FakeListenProvider>,
        hooks,
      );
      await page.getByTestId(IDS.ccButton).click();
      await expect(page.getByTestId(IDS.ccMenu)).toBeVisible();
      await everyWordFits(page);
      await expect(page).toHaveScreenshot(`listen-captions-menu-${lang}.png`);
    });

    test(`screenshot: Listen_WhenPollChipIn${L}_ShouldMatchScreenshot`, async ({ mount, page }) => {
      await page.setViewportSize(LANDSCAPE);
      await mount(withPoll, hooks);
      await expect(page.getByTestId(IDS.pollChip)).toBeVisible();
      await everyWordFits(page);
      await expect(page.getByTestId(IDS.pollChip)).toHaveScreenshot(`listen-poll-chip-${lang}.png`);
    });
  });
}

test('Listen_WhenTheReaderIsYue_ShouldShowZhHantWords', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  await mount(<ListenSheetHarness language="th" voices={voices} />, {
    hooksConfig: { lang: 'yue' },
  });
  await expect(page.getByTestId(IDS.start)).toHaveText(createI18n('zh-Hant').t('Start listening'));
});
