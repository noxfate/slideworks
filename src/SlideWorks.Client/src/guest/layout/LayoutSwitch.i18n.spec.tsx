import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import { AppRoutes } from '../../AppRoutes';
import { captionLine, captionsState } from '../../test-support/fixtures/captions';
import { guestView } from '../../test-support/fixtures/guestStates';
import { stubApi } from '../../test-support/stubApi';
import { stubDeckHub } from '../../test-support/stubDeckHub';
import { GuestFollowingHeader } from '../GuestFollowingHeader';
import {
  expectEveryControlFits,
  expectNoTemplateText,
  LANG_TITLE,
  LANGS,
  type Lang,
} from '../i18nFit';
import { LanguageChip } from '../language/LanguageChip';
import { GUEST_TEST_IDS, GUEST_TEST_IDS as IDS } from '../testIds';
import { GUEST_LAYOUT_KEY } from './guestLayout';

const view = guestView('live');
const DUO_OPEN = { width: 890, height: 626 };

test.use({ hasTouch: true });

type Mount = Parameters<Parameters<typeof test>[2]>[0]['mount'];

async function mountSwitch(mount: Mount, page: Page, lang: Lang) {
  await page.setViewportSize(DUO_OPEN);
  await mount(
    <div className="min-h-screen bg-(--sw-night-bg,#0b1020) p-4 text-white">
      <GuestFollowingHeader
        view={view}
        reconnecting={false}
        languageChip={<LanguageChip short="ไทย" label="ไทย" onOpen={() => {}} />}
      />
    </div>,
    { hooksConfig: { lang } },
  );
  await expect(page.getByTestId(IDS.layoutSwitch)).toBeVisible();
  await expect(page.getByTestId(IDS.layoutHint)).toBeVisible();
}

// The whole guest page in two panes, read in the guest's language.
async function mountTwoPanes(mount: Mount, page: Page, lang: Lang) {
  await page.setViewportSize(DUO_OPEN);
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    [GUEST_LAYOUT_KEY, 'two'],
  );
  const room = {
    round: 'r1',
    questions: 'open' as const,
    names: true,
    reactions: true,
    listRevision: 1,
  };
  const state = { ...view.state, room };
  const hub = await stubDeckHub(page, { audience: { state } });
  await stubApi(page, { '/api/join/482913': { json: { ...view, state } } });
  await mount(<AppRoutes />, { hooksConfig: { route: `/${lang}/j/482913`, lang } });
  await expect(page.getByTestId(GUEST_TEST_IDS.following)).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => hub.audienceJoins.length, { timeout: 15_000 }).toBeGreaterThan(0);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', { state: 'live', pausedBy: null }));
  hub.pushAudienceEvent(captionLine('finalTranslated'));
  await expect(page.getByTestId(GUEST_TEST_IDS.paneRight)).toBeVisible();
}

for (const lang of LANGS) {
  const title = LANG_TITLE[lang];

  test(`screenshot: LayoutSwitch_WhenOpenIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountSwitch(mount, page, lang);
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`layout-switch-open-${lang}.png`);
  });

  test(`screenshot: LayoutSwitch_WhenTwoPanesIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountTwoPanes(mount, page, lang);
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`layout-switch-two-panes-${lang}.png`);
  });

  test(`LayoutSwitch_WhenReadIn${title}_ShouldFitEveryButtonTabAndChip`, async ({
    mount,
    page,
  }) => {
    await mountSwitch(mount, page, lang);
    await expectEveryControlFits(page);
  });

  test(`LayoutSwitch_WhenReadIn${title}_ShouldShowNoTemplateText`, async ({ mount, page }) => {
    await mountSwitch(mount, page, lang);
    await expectNoTemplateText(page);
  });
}
