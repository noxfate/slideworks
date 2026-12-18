import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import { Link } from 'react-router-dom';
import { AppRoutes } from '../AppRoutes';
import { TRANSLATION_LOG_TALK_TEST_IDS as IDS } from '../admin/translations/log/talk/testIds';
import { me } from '../test-support/fixtures/screens';
import { translationLogTalk } from '../test-support/fixtures/translationLogTalk';
import { stubApi } from '../test-support/stubApi';

const API = '/api/admin/translation-log';
const talk = translationLogTalk();
const admin = { ...me, isAdmin: true, pendingRequests: 0 };
const routeFor = (runId: string) => ({
  hooksConfig: { route: `/admin/translations/log/${runId}` },
});

// Answers the GET for the run id asked for (SW-1430), and any other id with a 404.
async function serve(page: Page) {
  await stubApi(page, { '/api/me': { json: admin } });
  await page.route(`**${API}/*`, (call) => {
    const id = new URL(call.request().url()).pathname.split('/').pop();
    return id === talk.runId
      ? call.fulfill({ json: talk })
      : call.fulfill({ status: 404, json: { error: 'That talk has no log.' } });
  });
}

test('TranslationLogTalkPage_WhenRouted_ShouldReadItsRunId', async ({ mount, page }) => {
  await serve(page);
  await mount(<AppRoutes />, routeFor(talk.runId));

  await expect(page.getByTestId(IDS.title)).toHaveText('Q3 roadmap');
  await expect(page.getByTestId(IDS.subline)).toHaveText('2026-12-16 14:05 UTC · 2 lines');
  await expect(page.getByTestId(IDS.back)).toHaveAttribute('href', '/admin/translations?tab=log');
});

test('TranslationLogTalkPage_WhenRendered_ShouldLinkBothDownloads', async ({ mount, page }) => {
  await serve(page);
  await mount(<AppRoutes />, routeFor(talk.runId));

  await expect(page.getByTestId(IDS.downloadCsv)).toHaveAttribute(
    'href',
    `${API}/${talk.runId}/export?format=csv`,
  );
  await expect(page.getByTestId(IDS.downloadJson)).toHaveAttribute(
    'href',
    `${API}/${talk.runId}/export?format=json`,
  );
  await expect(page.getByTestId(IDS.downloadCsv)).toHaveText('Download CSV');
  await expect(page.getByTestId(IDS.downloadJson)).toHaveText('Download JSON');
});

test('TranslationLogTalkPage_WhenNotFound_ShouldShowServerMessageAndBackLink', async ({
  mount,
  page,
}) => {
  await serve(page);
  await mount(<AppRoutes />, routeFor('11111111-1111-4111-8111-111111111111'));

  await expect(page.getByTestId(IDS.failed)).toHaveText('That talk has no log.');
  await expect(page.getByTestId(IDS.back)).toHaveText('Back to the log');
  await expect(page.getByTestId(IDS.retry)).toHaveCount(0);
});

test('TranslationLogTalkPage_WhenLoadFails_ShouldOfferTryAgain', async ({ mount, page }) => {
  await stubApi(page, { '/api/me': { json: admin } });
  let calls = 0;
  await page.route(`**${API}/${talk.runId}`, (call) => {
    calls += 1;
    return calls === 1
      ? call.fulfill({ status: 500, json: { error: 'Boom.' } })
      : call.fulfill({ json: talk });
  });
  await mount(<AppRoutes />, routeFor(talk.runId));

  await expect(page.getByTestId(IDS.failed)).toContainText("This talk's log didn't load.");
  await page.getByRole('button', { name: 'Try again' }).click();

  await expect(page.getByTestId(IDS.title)).toHaveText('Q3 roadmap');
});

test('TranslationLogTalkPage_WhenTogglingModels_ShouldShowModelAndMs', async ({ mount, page }) => {
  await serve(page);
  await mount(<AppRoutes />, routeFor(talk.runId));

  const toggle = page.getByTestId(IDS.modelsToggle);
  await expect(page.getByText('Show models and timings', { exact: true })).toBeVisible();
  await expect(page.locator('label').filter({ has: toggle })).toHaveText('Show models and timings');
  await expect(page.getByTestId(IDS.deliveryModel)).toHaveCount(0);
  await toggle.click();

  const model = talk.lines[0].deliveries[0];
  await expect(page.getByTestId(IDS.deliveryModel).first()).toHaveText(
    `${model.model} · ${model.translateMs} ms`,
  );
});

test('TranslationLogTalkPage_WhenRunIdChanges_ShouldShowTheNewTalkWithModelsOff', async ({
  mount,
  page,
}) => {
  const other = translationLogTalk();
  other.runId = '22222222-2222-4222-8222-222222222222';
  other.deckTitle = 'Other talk';
  await stubApi(page, { '/api/me': { json: admin } });
  await page.route(`**${API}/*`, (call) => {
    const id = new URL(call.request().url()).pathname.split('/').pop();
    return id === other.runId ? call.fulfill({ json: other }) : call.fulfill({ json: talk });
  });
  await mount(
    <>
      <AppRoutes />
      <Link to={`/admin/translations/log/${other.runId}`}>Go to the other talk</Link>
    </>,
    routeFor(talk.runId),
  );
  await expect(page.getByTestId(IDS.title)).toHaveText('Q3 roadmap');
  await page.getByTestId(IDS.modelsToggle).check();

  await page.getByRole('link', { name: 'Go to the other talk' }).click();

  await expect(page.getByTestId(IDS.title)).toHaveText('Other talk');
  await expect(page.getByTestId(IDS.modelsToggle)).not.toBeChecked();
  await expect(page.getByTestId(IDS.deliveryModel)).toHaveCount(0);
});

test('screenshot: translation log talk, three languages, models shown', async ({ mount, page }) => {
  const three = translationLogTalk();
  three.languages = ['ja', 'th', 'es'];
  three.lines[0].deliveries.push({
    lang: 'es',
    text: 'La hoja de ruta tiene tres temas.',
    outcome: 'translated',
    model: 'hy-mt2-1.8b',
    translateMs: 301,
    sendMs: 2,
  });
  await stubApi(page, { '/api/me': { json: admin } });
  await page.route(`**${API}/*`, (call) => {
    const id = new URL(call.request().url()).pathname.split('/').pop();
    return id === three.runId
      ? call.fulfill({ json: three })
      : call.fulfill({ status: 404, json: { error: 'That talk has no log.' } });
  });
  await mount(<AppRoutes />, routeFor(three.runId));
  await page.getByTestId(IDS.modelsToggle).check();
  await expect(page.getByTestId(IDS.deliveryModel).first()).toBeVisible();

  await expect(page.getByTestId(IDS.page)).toHaveScreenshot('translation-log-talk.png');
});
