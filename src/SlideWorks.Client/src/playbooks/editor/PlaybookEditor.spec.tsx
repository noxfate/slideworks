import { test, expect } from '@playwright/experimental-ct-react';
import { playbookEditor, playbookVisibility } from '../../test-support/fixtures/playbooks';
import { stubPlaybooksApi } from '../../test-support/stubPlaybooksApi';
import type { PlaybookEditorView } from '../types';
import { PlaybookEditorHarness } from './testing/PlaybookEditorHarness';

const own: PlaybookEditorView = {
  ...playbookEditor,
  canEdit: true,
  owner: null,
  visibility: 'private',
};
const route = { hooksConfig: { route: `/playbooks/${own.id}` } };

test.describe('PlaybookEditor visibility', () => {
  test('shows the visibility the server answers, not the one asked for', async ({
    mount,
    page,
  }) => {
    await stubPlaybooksApi(page, {
      get: { status: 200, json: own },
      visibility: { status: 200, json: { visibility: 'private', pagesMadePublic: [] } },
    });
    await mount(<PlaybookEditorHarness />, route);
    await page.getByRole('radio', { name: 'Public' }).click();
    await expect(page.getByRole('radio', { name: 'Private' })).toBeChecked();
    await expect(page.getByTestId('playbook-about-card')).toContainText('Private');
  });

  test('a save that was running when the switch finished does not bring the old visibility back', async ({
    mount,
    page,
  }) => {
    await stubPlaybooksApi(page, {
      get: { status: 200, json: own },
      visibility: { status: 200, json: playbookVisibility },
    });
    let releaseSave: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      releaseSave = resolve;
    });
    // Registered after the stub, so it answers the save first: the same view, still private, once released.
    await page.route(new RegExp(`/api/playbooks/${own.id}$`), async (route) => {
      if (route.request().method() !== 'PUT') return route.fallback();
      await held;
      return route.fulfill({ status: 200, json: { ...own, revision: own.revision + 1 } });
    });
    await mount(<PlaybookEditorHarness />, route);
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('radio', { name: 'Public' }).click();
    await expect(page.getByRole('radio', { name: 'Public' })).toBeChecked();

    releaseSave();
    await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Public' })).toBeChecked();
    await expect(page.getByTestId('playbook-about-card')).toContainText('Public');
  });
});
