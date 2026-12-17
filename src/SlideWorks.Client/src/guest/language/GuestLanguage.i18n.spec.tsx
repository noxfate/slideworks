import { test, expect } from '@playwright/experimental-ct-react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page } from 'playwright/test';
import { AppRoutes } from '../../AppRoutes';
import { audienceState, guestView } from '../../test-support/fixtures/guestStates';
import { stubApi } from '../../test-support/stubApi';
import { stubDeckHub } from '../../test-support/stubDeckHub';
import { stubQuestionsApi } from '../../test-support/stubQuestionsApi';
import {
  expectEveryControlFits,
  expectNoTemplateText,
  LANG_TITLE,
  LANGS,
  type Lang,
} from '../i18nFit';
import { GUEST_TEST_IDS } from '../testIds';

test.use({ viewport: { width: 390, height: 844 } });

// Read from the zh-Hant catalogue, not typed here, so the check follows the translation.
const ZH_HANT: Record<string, string> = JSON.parse(
  readFileSync(
    resolve(process.cwd(), '../SlideWorks.Core.Client/src/i18n/catalogue/zh-Hant.json'),
    'utf8',
  ),
);

type Mount = Parameters<Parameters<typeof test>[2]>[0]['mount'];

// The deck's primary is Spanish, so a guest reading English, German, Thai or Japanese is off the primary and the phone's
// language starts them there with the banner and the fallback note (two lines still in the primary).
async function mountGuest(mount: Mount, page: Page, lang: string) {
  const base = guestView('live');
  const view = {
    ...base,
    translations: {
      ...base.translations!,
      primary: 'es',
      languages: [...base.translations!.languages].sort(
        (a, b) => Number(b.code === 'es') - Number(a.code === 'es'),
      ),
    },
    state: { ...base.state, language: { code: lang, fallbackLines: 2 } },
  };
  const hub = await stubDeckHub(page, { audience: { state: view.state } });
  hub.setLanguageReply(audienceState({ ...view.state }));
  await stubApi(page, { '/api/join/482913': { json: view } });
  await stubQuestionsApi(page, {});
  await mount(<AppRoutes />, { hooksConfig: { route: `/${lang}/j/482913`, lang } });
  await expect(page.getByTestId(GUEST_TEST_IDS.following)).toBeVisible({ timeout: 15_000 });
}

const chip = (page: Page) => page.getByTestId(GUEST_TEST_IDS.languageChip);

async function openSheet(mount: Mount, page: Page, lang: Lang) {
  await mountGuest(mount, page, lang);
  await chip(page).click();
  await expect(page.getByTestId(GUEST_TEST_IDS.languageSheet)).toBeVisible();
}

for (const lang of LANGS) {
  const title = LANG_TITLE[lang];

  test(`screenshot: GuestLanguage_WhenChipIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountGuest(mount, page, lang);
    await expect(chip(page)).toBeVisible();
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(chip(page)).toHaveScreenshot(`guest-language-chip-${lang}.png`);
  });

  test(`screenshot: GuestLanguage_WhenSheetOpenIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await openSheet(mount, page, lang);
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`guest-language-sheet-${lang}.png`);
  });

  test(`screenshot: GuestLanguage_WhenBannerIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountGuest(mount, page, lang);
    await expect(page.getByTestId(GUEST_TEST_IDS.languageBanner)).toBeVisible();
    await expect(page.getByTestId(GUEST_TEST_IDS.fallbackNote)).toBeVisible();
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`guest-language-banner-${lang}.png`);
  });

  test(`GuestLanguage_WhenReadIn${title}_ShouldFitEveryButtonTabAndChip`, async ({
    mount,
    page,
  }) => {
    await openSheet(mount, page, lang);
    await expectEveryControlFits(page);
  });

  test(`GuestLanguage_WhenReadIn${title}_ShouldShowNoTemplateText`, async ({ mount, page }) => {
    await openSheet(mount, page, lang);
    await expectNoTemplateText(page);
  });
}

test('GuestLanguage_WhenTheReaderIsYue_ShouldShowZhHantWordsAndKeepLangYue', async ({
  mount,
  page,
}) => {
  await mountGuest(mount, page, 'yue');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('yue');
  await expect(page.getByTestId(GUEST_TEST_IDS.languageBanner)).toBeVisible();
  await expect(page.getByTestId(GUEST_TEST_IDS.chip)).toHaveText(ZH_HANT.Live);
  await expectNoTemplateText(page);
});
