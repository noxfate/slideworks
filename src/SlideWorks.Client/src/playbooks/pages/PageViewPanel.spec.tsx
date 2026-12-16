import { test, expect } from '@playwright/experimental-ct-react';
import { pageEditor } from '../../test-support/fixtures/pages';
import { stubPagesApi } from '../../test-support/stubPagesApi';
import { PageViewPanel } from './PageViewPanel';
import { PICKER_TEST_IDS } from './picker/testIds';

test.describe('PageViewPanel', () => {
  test('view panel shows the page read only', async ({ mount, page }) => {
    const requests = await stubPagesApi(page, {
      get: { json: { ...pageEditor, owner: 'Alex Chen', visibility: 'public' } },
    });
    let closed = 0;
    await mount(<PageViewPanel pageId={pageEditor.id} onClose={() => closed++} />);
    await expect(page.getByTestId(PICKER_TEST_IDS.panelName)).toHaveText(pageEditor.name);
    await expect(page.getByTestId(PICKER_TEST_IDS.panelOwner)).toHaveText('By Alex Chen');
    await expect(page.getByTestId(PICKER_TEST_IDS.panelVisibility)).toHaveText('Public');
    await expect(page.getByTestId(PICKER_TEST_IDS.panelText)).toHaveText(pageEditor.text);
    await expect(page.getByRole('textbox')).toHaveCount(0);
    expect(requests.map((r) => r.id)).toEqual([pageEditor.id]);
    await page.getByTestId(PICKER_TEST_IDS.panelClose).click();
    expect(closed).toBe(1);
  });

  test('view panel says when the page is gone', async ({ mount, page }) => {
    await stubPagesApi(page, {
      get: { status: 404, json: { error: 'not_found', message: 'Not found.' } },
    });
    await mount(<PageViewPanel pageId="pg_gone" onClose={() => {}} />);
    await expect(page.getByTestId(PICKER_TEST_IDS.panelGone)).toHaveText(
      "This page isn't there for you any more. Its owner may have made it private or deleted it.",
    );
  });

  test('view panel renders nothing while closed', async ({ mount, page }) => {
    await stubPagesApi(page);
    await mount(<PageViewPanel pageId={null} onClose={() => {}} />);
    await expect(page.getByTestId('page-view-panel')).toHaveCount(0);
  });
});
