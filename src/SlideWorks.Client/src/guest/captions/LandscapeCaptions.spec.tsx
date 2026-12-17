import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import { AppRoutes } from '../../AppRoutes';
import { CAPTIONS_TEST_IDS as IDS } from '../../captions/testIds';
import { captionLine, captionsState } from '../../test-support/fixtures/captions';
import { guestView } from '../../test-support/fixtures/guestStates';
import { stubApi } from '../../test-support/stubApi';
import { stubDeckHub } from '../../test-support/stubDeckHub';

const view = guestView('live');
const LANDSCAPE = { width: 844, height: 390 };
const LIVE = { state: 'live', pausedBy: null } as const;

async function openGuest(page: Page, mount: Parameters<Parameters<typeof test>[2]>[0]['mount']) {
  const hub = await stubDeckHub(page, { audience: { state: view.state } });
  await stubApi(page, { '/api/join/482913': { json: view } });
  const component = await mount(<AppRoutes />, { hooksConfig: { route: '/j/482913' } });
  await expect(page.getByTestId('guest-slide')).toBeVisible();
  return { hub, component };
}

test('LandscapeCaptions_WhenLandscape_ShouldShowTwoLines', async ({ mount, page }) => {
  await page.setViewportSize(LANDSCAPE);
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  for (const seq of [1, 2, 3]) {
    hub.pushAudienceEvent(captionLine('finalTranslated', { seq, lang: 'en', text: `line ${seq}` }));
  }

  const lines = page.getByTestId(IDS.guestLine);
  await expect(lines).toHaveText(['line 2', 'line 3']);
  await expect(page.getByTestId(IDS.guestHide)).toHaveCount(0);
  // Taps reach the slide's tap layer through the captions.
  await expect(page.getByTestId(IDS.guestStrip)).toHaveCSS('pointer-events', 'none');
});

test('screenshot: LandscapeCaptions_WhenLandscape_ShouldMatchScreenshot', async ({
  mount,
  page,
}) => {
  await page.setViewportSize(LANDSCAPE);
  // The guest is in Thai: only Thai lines reach its feed.
  await page.addInitScript(() => sessionStorage.setItem('sw-guest-language:482913', 'th'));
  const { hub } = await openGuest(page, mount);
  hub.pushAudienceEvent(captionsState('pausedLeftApp', LIVE));
  hub.pushAudienceEvent(captionLine('finalTranslated'));
  await expect(page.getByTestId(IDS.guestLine)).toBeVisible();

  await expect(page).toHaveScreenshot('guest-captions-landscape-844.png');
});
