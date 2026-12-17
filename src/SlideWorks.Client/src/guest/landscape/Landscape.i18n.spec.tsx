import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import { FakeListenProvider } from '../../test-support/listen/fakeListen';
import {
  expectEveryControlFits,
  expectNoTemplateText,
  LANG_TITLE,
  LANGS,
  type Lang,
} from '../i18nFit';
import { LISTEN_TEST_IDS } from '../listen/testIds';
import { GUEST_TEST_IDS } from '../testIds';
import { LandscapeLayer } from './LandscapeLayer';
import { PortraitHint } from './PortraitHint';

const LANDSCAPE = { width: 844, height: 390 };
const PORTRAIT = { width: 390, height: 844 };

type Mount = Parameters<Parameters<typeof test>[2]>[0]['mount'];

// The overlay offers Listen when the guest reads a language that isn't the speaker's, so the sample reads Thai.
async function mountOverlay(mount: Mount, page: Page, lang: Lang) {
  await page.setViewportSize(LANDSCAPE);
  await mount(
    <FakeListenProvider overrides={{ shown: true, status: 'off', language: 'th' }}>
      <LandscapeLayer
        index={3}
        count={12}
        connected
        progress={0.25}
        languageChip={<span>ไทย</span>}
      />
    </FakeListenProvider>,
    { hooksConfig: { lang } },
  );
  await page.evaluate(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
      value: () => Promise.resolve(),
      configurable: true,
      writable: true,
    });
  });
  await page.getByRole('button').first().click();
  await expect(page.getByTestId(GUEST_TEST_IDS.landscapeOverlay)).toBeVisible();
  await expect(page.getByTestId(LISTEN_TEST_IDS.overlayListen)).toBeVisible();
}

async function mountPortraitHint(mount: Mount, page: Page, lang: Lang) {
  await page.setViewportSize(PORTRAIT);
  await mount(<PortraitHint />, { hooksConfig: { lang } });
  await expect(page.getByTestId(GUEST_TEST_IDS.portraitHint)).toBeVisible();
}

for (const lang of LANGS) {
  const title = LANG_TITLE[lang];

  test(`screenshot: Landscape_WhenOverlayIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountOverlay(mount, page, lang);
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`landscape-overlay-${lang}.png`);
  });

  test(`screenshot: Landscape_WhenPortraitHintIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountPortraitHint(mount, page, lang);
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`landscape-portrait-hint-${lang}.png`);
  });

  test(`Landscape_WhenReadIn${title}_ShouldFitEveryButtonTabAndChip`, async ({ mount, page }) => {
    await mountOverlay(mount, page, lang);
    await expectEveryControlFits(page);
  });

  test(`Landscape_WhenReadIn${title}_ShouldShowNoTemplateText`, async ({ mount, page }) => {
    await mountOverlay(mount, page, lang);
    await expectNoTemplateText(page);
  });
}
