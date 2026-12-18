import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import { AppRoutes } from '../../../AppRoutes';
import { AdminTranslationsPage } from '../../../pages/AdminTranslationsPage';
import { adminTranslations } from '../../../test-support/fixtures/adminTranslations';
import { me } from '../../../test-support/fixtures/screens';
import { translationLog } from '../../../test-support/fixtures/translationLog';
import { LocationProbe } from '../../../test-support/LocationProbe';
import { stubApi } from '../../../test-support/stubApi';
import { TRANSLATION_LOG_TEST_IDS as IDS } from './testIds';
import type { TranslationLogListView } from './types';

const route = { hooksConfig: { route: '/admin/translations?tab=log' } };
const admin = { ...me, isAdmin: true, pendingRequests: 0 };
const VIEW = '/api/admin/translations';
const LIST = '/api/admin/translation-log';
const on = { ...adminTranslations, translationLog: true };

// Serves the view and answers each read of the list with `answer(n)` (n counts from 1), returning the read count.
async function serve(
  page: Page,
  view: typeof adminTranslations,
  answer: (n: number) => { status?: number; json: unknown },
) {
  const reads = { count: 0 };
  await stubApi(page, { '/api/me': { json: admin }, [VIEW]: { json: view } });
  await page.route(`**${LIST}`, (call) => {
    reads.count += 1;
    return call.fulfill(answer(reads.count));
  });
  return reads;
}

test('TranslationLogTab_WhenOpened_ShouldListTalksFromItsOwnRequest', async ({ mount, page }) => {
  const reads = await serve(page, on, () => ({ json: translationLog() }));
  await mount(<AdminTranslationsPage />, route);

  const rows = page.getByTestId(IDS.row);
  await expect(rows).toHaveCount(2);
  await expect(page.getByTestId(IDS.table).getByRole('columnheader')).toHaveText([
    'Talk',
    'Started',
    'Languages',
    'Lines',
  ]);
  await expect(rows.first()).toHaveText('Q3 roadmap2026-12-16 14:05 UTCEnglish, 日本語, ไทย2');
  const link = page.getByTestId(IDS.talkLink).first();
  await expect(link).toHaveAttribute(
    'href',
    '/admin/translations/log/0b6f7f6e-3c1a-4a52-9d0e-6a1f2c8d4e11',
  );
  expect(reads.count).toBe(1);
});

test('TranslationLogTab_WhenTalkClicked_ShouldGoToTalkRoute', async ({ mount, page }) => {
  await serve(page, on, () => ({ json: translationLog() }));
  await mount(
    <LocationProbe>
      <AppRoutes />
    </LocationProbe>,
    route,
  );

  await page.getByRole('link', { name: 'Team offsite' }).click();

  await expect(page.getByTestId('location')).toHaveText(
    '/admin/translations/log/5d2c91aa-71e4-4c0b-8f36-2b9e07a3c5d8',
  );
});

test('TranslationLogTab_WhenOffAndEmpty_ShouldSayLogIsOff', async ({ mount, page }) => {
  await serve(page, adminTranslations, () => ({ json: { on: false, talks: [] } }));
  await mount(<AdminTranslationsPage />, route);

  await expect(page.getByTestId(IDS.empty)).toHaveText('The log is off. No talks are logged.');
  await expect(page.getByTestId(IDS.clearAll)).toHaveCount(0);
});

test('TranslationLogTab_WhenOnAndEmpty_ShouldSayNoTalksYet', async ({ mount, page }) => {
  await serve(page, on, () => ({ json: { on: true, talks: [] } }));
  await mount(<AdminTranslationsPage />, route);

  await expect(page.getByTestId(IDS.empty)).toHaveText('No talks logged yet.');
  await expect(page.getByTestId(IDS.clearAll)).toHaveCount(0);
});

test('TranslationLogTab_WhenListFails_ShouldOfferTryAgain', async ({ mount, page }) => {
  await serve(page, on, () => ({ status: 500, json: { error: 'Boom.' } }));
  await mount(<AdminTranslationsPage />, route);

  await expect(page.getByTestId(IDS.failed)).toContainText("The translation log didn't load.");
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.getByTestId(IDS.table)).toHaveCount(0);
});

test('TranslationLogTab_WhenTryAgain_ShouldReadAgain', async ({ mount, page }) => {
  const reads = await serve(page, on, (n) =>
    n === 1 ? { status: 500, json: { error: 'Boom.' } } : { json: translationLog() },
  );
  await mount(<AdminTranslationsPage />, route);

  await page.getByRole('button', { name: 'Try again' }).click();

  await expect(page.getByTestId(IDS.row)).toHaveCount(2);
  await expect(page.getByTestId(IDS.failed)).toHaveCount(0);
  expect(reads.count).toBe(2);
});

test('TranslationLogTab_WhenLanguageUnknown_ShouldShowCode', async ({ mount, page }) => {
  const list: TranslationLogListView = translationLog();
  list.talks[0].languages = ['en', 'xx'];
  await serve(page, on, () => ({ json: list }));
  await mount(<AdminTranslationsPage />, route);

  await expect(page.getByTestId(IDS.row).first()).toContainText('English, xx');
});

test('screenshot: translation log tab with talks', async ({ mount, page }) => {
  await serve(page, on, () => ({ json: translationLog() }));
  await mount(<AdminTranslationsPage />, route);
  await expect(page.getByTestId(IDS.row)).toHaveCount(2);

  await expect(page.getByTestId('admin-translations-page')).toHaveScreenshot(
    'translation-log-tab-with-talks.png',
  );
});

test('screenshot: translation log tab off and empty', async ({ mount, page }) => {
  await serve(page, adminTranslations, () => ({ json: { on: false, talks: [] } }));
  await mount(<AdminTranslationsPage />, route);
  await expect(page.getByTestId(IDS.empty)).toBeVisible();

  await expect(page.getByTestId('admin-translations-page')).toHaveScreenshot(
    'translation-log-tab-off-and-empty.png',
  );
});
