import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import { AppRoutes } from '../AppRoutes';
import { deckPlay } from '../test-support/fixtures/screens';
import { LocationProbe } from '../test-support/LocationProbe';
import { stubDeckHub } from '../test-support/stubDeckHub';

const playPath = `/api/play/${deckPlay.id}`;
const thaiPlayPath = `/th${playPath}`;
const canonical = `/d/${deckPlay.id}/${deckPlay.slug}`;

// Answers every read of the play route, in any language, and records each one's path with its query.
async function stubPlay(page: Page) {
  const queries: string[] = [];
  await page.route(
    (url) => url.pathname === playPath || url.pathname === thaiPlayPath,
    (route) => {
      const url = new URL(route.request().url());
      queries.push(url.pathname + url.search);
      return route.fulfill({ json: deckPlay });
    },
  );
  return queries;
}

test('PlayerPage_WhenThaiSegment_ShouldAskThePlayRouteForThai', async ({ mount, page }) => {
  const queries = await stubPlay(page);

  await mount(<AppRoutes />, { hooksConfig: { route: `/th${canonical}` } });

  await expect(page.getByTestId('player')).toBeVisible();
  expect(queries.length).toBeGreaterThan(0);
  expect(new Set(queries)).toEqual(new Set([thaiPlayPath]));
});

test('PlayerPage_WhenThaiSegmentAndPresent_ShouldReadThePrimary', async ({ mount, page }) => {
  await stubDeckHub(page);
  const queries = await stubPlay(page);

  await mount(<AppRoutes />, { hooksConfig: { route: `/th${canonical}?present` } });

  await expect(page.getByTestId('player')).toBeVisible();
  expect(queries.length).toBeGreaterThan(0);
  expect(new Set(queries)).toEqual(new Set([playPath]));
});

test('PlayerPage_WhenStaleSlugUnderThai_ShouldReplaceItKeepingTheSegment', async ({
  mount,
  page,
}) => {
  await stubPlay(page);

  await mount(
    <LocationProbe>
      <AppRoutes />
    </LocationProbe>,
    { hooksConfig: { route: `/th/d/${deckPlay.id}/old-slug` } },
  );

  await expect(page.getByTestId('player')).toBeVisible();
  await expect(page.getByTestId('location')).toHaveText(`/th${canonical}`);
});

test('PlayerPage_WhenStaleSlugWithQueryLanguage_ShouldDropItKeepingPresent', async ({
  mount,
  page,
}) => {
  await stubDeckHub(page);
  await stubPlay(page);

  await mount(
    <LocationProbe>
      <AppRoutes />
    </LocationProbe>,
    { hooksConfig: { route: `/th/d/${deckPlay.id}/old-slug?present&language=th` } },
  );

  await expect(page.getByTestId('player')).toBeVisible();
  await expect(page.getByTestId('location')).toHaveText(`/th${canonical}?present`);
});
