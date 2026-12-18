import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import { AdminTranslationsPage } from '../../../pages/AdminTranslationsPage';
import { adminTranslations } from '../../../test-support/fixtures/adminTranslations';
import { me } from '../../../test-support/fixtures/screens';
import { translationLog } from '../../../test-support/fixtures/translationLog';
import { stubApi } from '../../../test-support/stubApi';
import { TRANSLATION_LOG_TEST_IDS as IDS } from './testIds';

const route = { hooksConfig: { route: '/admin/translations?tab=log' } };
const API = '/api/admin/translations';

// Serves the view and the list and answers PUT log with `answer`, returning the bodies it was sent and the list reads.
async function serve(page: Page, answer: { status?: number; json: unknown }) {
  const bodies: unknown[] = [];
  const reads = { count: 0 };
  await stubApi(page, {
    '/api/me': { json: { ...me, isAdmin: true, pendingRequests: 0 } },
  });
  await page.route(`**${API}/log`, (call) => {
    bodies.push(call.request().postDataJSON());
    return call.fulfill({ status: answer.status ?? 200, json: answer.json });
  });
  await page.route(`**${API}`, (call) => call.fulfill({ json: adminTranslations }));
  await page.route('**/api/admin/translation-log', (call) => {
    reads.count += 1;
    return call.fulfill({ json: { ...translationLog(), on: reads.count > 1 } });
  });
  return { bodies, reads };
}

const toggle = (page: Page) => page.getByTestId(IDS.switchToggle);

test('TranslationLogSwitch_WhenTurnedOn_ShouldPutOnAndToast', async ({ mount, page }) => {
  const { bodies, reads } = await serve(page, {
    json: { ...adminTranslations, translationLog: true },
  });
  await mount(<AdminTranslationsPage />, route);
  await expect(toggle(page)).not.toBeChecked();

  await toggle(page).click();

  await expect(toggle(page)).toBeChecked();
  await expect(page.getByRole('status')).toHaveText(
    'Translation log on. Applies to the next sentence.',
  );
  expect(bodies).toEqual([{ on: true }]);
  await expect.poll(() => reads.count).toBe(2);
});

test('TranslationLogSwitch_WhenPutRefused_ShouldShowServerMessage', async ({ mount, page }) => {
  const { reads } = await serve(page, { status: 400, json: { error: 'Nope.' } });
  await mount(<AdminTranslationsPage />, route);

  await toggle(page).click();

  await expect(page.getByTestId(IDS.switchError)).toHaveText('Nope.');
  await expect(toggle(page)).not.toBeChecked();
  expect(reads.count).toBe(1);
});
