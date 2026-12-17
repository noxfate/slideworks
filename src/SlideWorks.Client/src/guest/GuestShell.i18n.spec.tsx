import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import { AppRoutes } from '../AppRoutes';
import { guestView } from '../test-support/fixtures/guestStates';
import { stubApi } from '../test-support/stubApi';
import { GuestScreens } from './GuestScreens';
import {
  expectEveryControlFits,
  expectNoTemplateText,
  LANG_TITLE,
  LANGS,
  type Lang,
} from './i18nFit';
import { GUEST_TEST_IDS, JOIN_CODE_TEST_IDS, joinCodeBoxTestId } from './testIds';

test.use({ viewport: { width: 390, height: 780 } });

type Mount = Parameters<Parameters<typeof test>[2]>[0]['mount'];
type Status = 'live' | 'offline' | 'reconnecting' | 'needs_cookies';

const noListening = () => Promise.resolve();
const noop = () => {};

async function mountScreen(
  mount: Mount,
  lang: Lang,
  phase: 'lobby' | 'live' | 'ended',
  status: Status,
) {
  const view = guestView(phase);
  await mount(
    <GuestScreens
      view={{ ...view, look: { ...view.look, logo: null } }}
      state={view.state}
      status={status}
      onRetry={noop}
      setListening={noListening}
    />,
    { hooksConfig: { lang } },
  );
}

async function mountFollowing(mount: Mount, page: Page, lang: Lang) {
  await page.clock.install();
  await mountScreen(mount, lang, 'live', 'live');
  await page.clock.runFor(2100);
  await expect(page.getByTestId(GUEST_TEST_IDS.following)).toBeVisible();
}

async function mountJoinPage(mount: Mount, page: Page, lang: Lang) {
  await stubApi(page, {});
  await mount(<AppRoutes />, { hooksConfig: { route: `/${lang}/join`, lang } });
  await expect(page.getByTestId(joinCodeBoxTestId(1))).toBeFocused();
}

async function mountRefusedCode(mount: Mount, page: Page, lang: Lang) {
  await stubApi(page, { '/api/join/482931': { status: 404, json: { error: 'no_session' } } });
  await mount(<AppRoutes />, { hooksConfig: { route: `/${lang}/j/482931`, lang } });
  await expect(page.getByTestId(JOIN_CODE_TEST_IDS.error)).toBeVisible();
}

async function mountPrivacySheet(mount: Mount, page: Page, lang: Lang) {
  await mountScreen(mount, lang, 'lobby', 'live');
  await page.getByTestId(GUEST_TEST_IDS.privacyOpen).click();
  await expect(page.getByTestId(GUEST_TEST_IDS.privacySheet)).toBeVisible();
}

for (const lang of LANGS) {
  const title = LANG_TITLE[lang];

  test(`screenshot: GuestShell_WhenJoinCodePageIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountJoinPage(mount, page, lang);
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`guest-shell-join-code-${lang}.png`);
  });

  test(`screenshot: GuestShell_WhenJoinCodeRefusedIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountRefusedCode(mount, page, lang);
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`guest-shell-join-code-refused-${lang}.png`);
  });

  test(`screenshot: GuestShell_WhenLobbyIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountScreen(mount, lang, 'lobby', 'live');
    await expect(page.getByTestId(GUEST_TEST_IDS.lobby)).toBeVisible();
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`guest-shell-lobby-${lang}.png`);
  });

  test(`screenshot: GuestShell_WhenFollowingIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountFollowing(mount, page, lang);
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`guest-shell-following-${lang}.png`);
  });

  test(`screenshot: GuestShell_WhenReconnectingIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountScreen(mount, lang, 'lobby', 'reconnecting');
    await expect(page.getByTestId(GUEST_TEST_IDS.reconnecting)).toBeVisible();
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`guest-shell-reconnecting-${lang}.png`);
  });

  test(`screenshot: GuestShell_WhenOfflineIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountScreen(mount, lang, 'live', 'offline');
    await expect(page.getByTestId(GUEST_TEST_IDS.offline)).toBeVisible();
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`guest-shell-offline-${lang}.png`);
  });

  test(`screenshot: GuestShell_WhenEndedIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountScreen(mount, lang, 'ended', 'live');
    await expect(page.getByTestId(GUEST_TEST_IDS.ended)).toBeVisible();
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`guest-shell-ended-${lang}.png`);
  });

  test(`screenshot: GuestShell_WhenNeedsCookiesIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountScreen(mount, lang, 'live', 'needs_cookies');
    await expect(page.getByTestId(GUEST_TEST_IDS.needsCookies)).toBeVisible();
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`guest-shell-needs-cookies-${lang}.png`);
  });

  test(`screenshot: GuestShell_WhenPrivacySheetOpenIn${title}_ShouldMatchScreenshot`, async ({
    mount,
    page,
  }) => {
    await mountPrivacySheet(mount, page, lang);
    await expectEveryControlFits(page);
    await expectNoTemplateText(page);
    await expect(page).toHaveScreenshot(`guest-shell-privacy-sheet-${lang}.png`);
  });

  test(`GuestShell_WhenReadIn${title}_ShouldFitEveryButtonTabAndChip`, async ({ mount, page }) => {
    await mountFollowing(mount, page, lang);
    await expectEveryControlFits(page);
  });

  test(`GuestShell_WhenReadIn${title}_ShouldShowNoTemplateText`, async ({ mount, page }) => {
    await mountPrivacySheet(mount, page, lang);
    await expectNoTemplateText(page);
  });
}
