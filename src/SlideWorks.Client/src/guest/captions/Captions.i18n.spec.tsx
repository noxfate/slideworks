import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import type { CaptionFeed } from '../../captions/captionFeed';
import { CAPTIONS_TEST_IDS as IDS } from '../../captions/testIds';
import type { CaptionsState } from '../../captions/types';
import { captionLine, captionsState } from '../../test-support/fixtures/captions';
import { CaptionsHarness } from '../../test-support/listen/CaptionsHarness';
import { FakeListenProvider } from '../../test-support/listen/fakeListen';
import { LANGS, LANG_TITLE, expectEveryControlFits, type Lang } from '../i18nFit';
import { expectNoTemplateWords } from '../i18nFitBoxes';
import { SubtitleStrip } from './SubtitleStrip';

const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };
const SPEAKER = 'Sam Rivera';
const LIVE: Partial<CaptionsState> = { state: 'live', pausedBy: null, speakerName: SPEAKER };

// Caption text is content in the reader's language, so each language reads its own line (the translation of one sentence).
const SHORT: Record<Lang, string> = {
  en: 'Slice by user action, not by layer.',
  de: 'Nach Nutzeraktion schneiden, nicht nach Schicht.',
  th: 'ขั้นแรกที่ต้องแบ่งคือการกระทำของผู้ใช้ ไม่ใช่เลเยอร์',
  ja: 'レイヤーではなく、ユーザーの操作で分割します。',
};
const LONG: Record<Lang, string> = {
  en: 'Smaller changes are reviewed the same day, and when something breaks there is far less to roll back, so people see the work sooner and tell us what they think.',
  de: 'Kleinere Änderungen werden noch am selben Tag geprüft, und wenn etwas kaputtgeht, muss viel weniger zurückgenommen werden, sodass alle die Arbeit früher sehen und uns sagen, was sie davon halten.',
  th: 'การเปลี่ยนแปลงที่เล็กลงได้รับการรีวิวภายในวันเดียวกัน และเมื่อมีอะไรพัง ก็มีสิ่งที่ต้องย้อนกลับน้อยกว่ามาก ผู้ใช้ได้เห็นงานเร็วขึ้นและบอกเรา',
  ja: '小さな変更はその日のうちにレビューされ、何か壊れても戻す作業がずっと少なくて済むので、皆さんが早く成果を見て、感想を伝えられます。',
};
const MIXED = 'ทีมใช้ pull request ขนาดเล็ก และ review ภายในวันเดียวกัน ผ่าน GitHub Actions';

// The guest reads `lang` captions translated from another language, so the header names the source language.
const lineOf = (lang: Lang, seq: number, text: string) =>
  captionLine('finalTranslated', { seq, text, lang, from: lang === 'en' ? 'de' : 'en' });

const feedOf = (state: CaptionsState, ...lines: ReturnType<typeof lineOf>[]): CaptionFeed => ({
  state,
  lines,
  partial: null,
});
const liveState = () => captionsState('pausedLeftApp', LIVE);

const strip = (feed: CaptionFeed) => (
  <FakeListenProvider overrides={{ shown: true, status: 'off', language: 'th' }}>
    <div className="w-[366px] bg-(--sw-night) p-3">
      <SubtitleStrip feed={feed} hidden={false} onHide={() => undefined} onShow={() => undefined} />
    </div>
  </FakeListenProvider>
);

async function everyWordFits(page: Page) {
  await expectEveryControlFits(page);
  await expectNoTemplateWords(page);
}

for (const lang of LANGS) {
  const L = LANG_TITLE[lang];
  const hooks = { hooksConfig: { lang } };
  const lines = [lineOf(lang, 1, SHORT[lang]), lineOf(lang, 2, LONG[lang])];

  test.describe(lang, () => {
    test(`Captions_WhenReadIn${L}_ShouldFitEveryButtonAndChip`, async ({ mount, page }) => {
      await page.setViewportSize(PORTRAIT);
      await mount(strip(feedOf(liveState(), ...lines)), hooks);
      await expect(page.getByTestId(IDS.guestStrip)).toBeVisible();
      await expectEveryControlFits(page);
    });

    test(`Captions_WhenReadIn${L}_ShouldShowNoTemplateText`, async ({ mount, page }) => {
      await page.setViewportSize(PORTRAIT);
      await mount(strip(feedOf(liveState(), ...lines)), hooks);
      await expect(page.getByTestId(IDS.guestStrip)).toBeVisible();
      await expectNoTemplateWords(page);
    });

    test(`screenshot: Captions_WhenStripIn${L}_ShouldMatchScreenshot`, async ({ mount, page }) => {
      await page.setViewportSize(PORTRAIT);
      await mount(strip(feedOf(liveState(), lineOf(lang, 1, SHORT[lang]))), hooks);
      await expect(page.getByTestId(IDS.guestLine).first()).toBeVisible();
      await everyWordFits(page);
      await expect(page.getByTestId(IDS.guestStrip)).toHaveScreenshot(`captions-strip-${lang}.png`);
    });

    test(`screenshot: Captions_WhenLongLineIn${L}_ShouldMatchScreenshot`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize(PORTRAIT);
      await mount(strip(feedOf(liveState(), lineOf(lang, 1, LONG[lang]))), hooks);
      await expect(page.getByTestId(IDS.guestLine).first()).toBeVisible();
      await everyWordFits(page);
      await expect(page.getByTestId(IDS.guestStrip)).toHaveScreenshot(
        `captions-long-line-${lang}.png`,
      );
    });

    test(`screenshot: Captions_WhenStatusIn${L}_ShouldMatchScreenshot`, async ({ mount, page }) => {
      await page.setViewportSize(PORTRAIT);
      const statuses = [
        captionsState('pausedLeftApp', { pausedBy: 'speaker', speakerName: SPEAKER }),
        captionsState('pausedLeftApp', { speakerName: SPEAKER }),
        captionsState('reconnecting', { speakerName: SPEAKER }),
      ];
      await mount(
        <div className="flex flex-col gap-2">
          {statuses.map((state) => (
            <div key={`${state.state}-${state.pausedBy}`}>{strip(feedOf(state))}</div>
          ))}
          {strip(feedOf(liveState()))}
        </div>,
        hooks,
      );
      await expect(page.getByTestId(IDS.guestReconnecting)).toBeVisible();
      await expect(page.getByTestId(IDS.guestPaused)).toBeVisible();
      await everyWordFits(page);
      await expect(page).toHaveScreenshot(`captions-status-${lang}.png`);
    });

    test(`screenshot: Captions_WhenLandscapeIn${L}_ShouldMatchScreenshot`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize(LANDSCAPE);
      await mount(<CaptionsHarness feed={feedOf(liveState(), ...lines)} />, hooks);
      await expect(page.getByTestId(IDS.guestStrip)).toBeVisible();
      await everyWordFits(page);
      await expect(page).toHaveScreenshot(`captions-landscape-${lang}.png`);
    });
  });
}

test('Captions_WhenTheLineMixesThaiAndLatin_ShouldWrapInsideTheStrip', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  await mount(strip(feedOf(liveState(), lineOf('th', 1, MIXED))), { hooksConfig: { lang: 'th' } });
  const box = await page.getByTestId(IDS.guestStrip).boundingBox();
  const row = await page.getByTestId(IDS.guestLine).first().boundingBox();
  expect(row!.x).toBeGreaterThanOrEqual(box!.x);
  expect(row!.x + row!.width).toBeLessThanOrEqual(box!.x + box!.width);
  await expectEveryControlFits(page);
});
