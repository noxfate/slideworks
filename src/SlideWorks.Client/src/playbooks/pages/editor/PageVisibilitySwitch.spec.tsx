import { test, expect } from '@playwright/experimental-ct-react';
import { pageEditor } from '../../../test-support/fixtures/pages';
import { stubPagesApi } from '../../../test-support/stubPagesApi';
import { PageEditorHarness } from './testing/PageEditorHarness';
import type { PageEditorView, PageVisibilityView } from '../types';
import { PAGE_EDITOR_TEST_IDS } from './testIds';

const publicPage: PageEditorView = pageEditor;
const privatePage: PageEditorView = { ...pageEditor, visibility: 'private' };
const at = { hooksConfig: { route: `/playbooks/pages/${pageEditor.id}` } };
const answer = (patch: Partial<PageVisibilityView>): { json: PageVisibilityView } => ({
  json: {
    visibility: 'private',
    applied: false,
    othersLosing: 0,
    playbooksMadePrivate: [],
    ...patch,
  },
});
const visibilityBodies = (requests: { call: string; body: unknown }[]) =>
  requests.filter((request) => request.call === 'visibility').map((request) => request.body);

test.describe('PageVisibilitySwitch', () => {
  test('making it public names the server', async ({ mount, page }) => {
    const requests = await stubPagesApi(page, {
      get: [{ json: privatePage }, { json: privatePage }, { json: publicPage }],
      visibility: [
        answer({ visibility: 'public' }),
        answer({ visibility: 'public', applied: true }),
      ],
    });
    await mount(<PageEditorHarness />, at);
    await page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPublic).click();

    const dialog = page.getByRole('dialog');
    await expect(
      dialog.getByRole('heading', { name: `Make "${pageEditor.name}" public?` }),
    ).toBeVisible();
    await expect(dialog).toContainText(
      'Everyone signed in to slideworks.example can read it, use it in their playbooks and copy it. Only you can edit it.',
    );
    await expect(dialog).toContainText('Your later edits reach their playbooks on the next run.');
    await dialog.getByRole('button', { name: 'Make public' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPublic)).toBeChecked();
    expect(visibilityBodies(requests)).toEqual([
      { visibility: 'public', confirm: false },
      { visibility: 'public', confirm: true },
    ]);
  });

  test('making it private warns about others and your public playbooks', async ({
    mount,
    page,
  }) => {
    const requests = await stubPagesApi(page, {
      get: [{ json: publicPage }, { json: publicPage }, { json: privatePage }],
      visibility: [
        answer({
          othersLosing: 1,
          playbooksMadePrivate: [{ id: 'pbk_7Hq2xVm4Tn8K', name: 'Sprint review' }],
        }),
        answer({ applied: true, othersLosing: 1 }),
      ],
    });
    await mount(<PageEditorHarness />, at);
    await page.getByLabel('What it is for').fill('Unsaved edit');
    await page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPrivate).click();

    const dialog = page.getByRole('dialog');
    await expect(
      dialog.getByRole('heading', { name: `Make "${pageEditor.name}" private?` }),
    ).toBeVisible();
    await expect(dialog).toContainText(
      "It's in 3 playbooks. 1 by other people lose it: the part shows as missing there, and their runs skip it.",
    );
    await expect(dialog).toContainText(
      "Sprint review is public, and a public playbook can't use a private page, so it becomes private too.",
    );
    await dialog.getByRole('button', { name: 'Make both private' }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPrivate)).toBeChecked();
    // A switch is not a save: the draft stays.
    await expect(page.getByLabel('What it is for')).toHaveValue('Unsaved edit');
    expect(visibilityBodies(requests)).toEqual([
      { visibility: 'private', confirm: false },
      { visibility: 'private', confirm: true },
    ]);
    expect(requests.filter((request) => request.call === 'save')).toHaveLength(0);
  });

  test('a newer revision from the re-read keeps the typed draft', async ({ mount, page }) => {
    const newer = {
      ...privatePage,
      revision: publicPage.revision + 1,
      purpose: 'Changed by someone',
    };
    const requests = await stubPagesApi(page, {
      get: [{ json: publicPage }, { json: publicPage }, { json: newer }],
      visibility: [answer({}), answer({ applied: true })],
      save: {
        status: 409,
        json: { error: 'revision_stale', message: 'This page changed after you opened it.' },
      },
    });
    await mount(<PageEditorHarness />, at);
    await page.getByLabel('What it is for').fill('Unsaved edit');
    await page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPrivate).click();
    await expect(page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPrivate)).toBeChecked();
    await expect(page.getByLabel('What it is for')).toHaveValue('Unsaved edit');

    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByTestId(PAGE_EDITOR_TEST_IDS.conflictCard)).toBeVisible();
    const saves = requests.filter((request) => request.call === 'save');
    expect((saves[0].body as { revision: number }).revision).toBe(publicPage.revision);
  });

  test('one playbook reads "1 playbook" in the make private dialog', async ({ mount, page }) => {
    await stubPagesApi(page, {
      get: { json: { ...publicPage, usedIn: { yours: [], others: 1 } } },
      visibility: answer({ othersLosing: 1 }),
    });
    await mount(<PageEditorHarness />, at);
    await page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPrivate).click();
    await expect(page.getByRole('dialog')).toContainText(
      "It's in 1 playbook. 1 by other people lose it: the part shows as missing there, and their runs skip it.",
    );
  });

  test('the dialog counts from a re-read, not from when the editor opened', async ({
    mount,
    page,
  }) => {
    const alexAdded = { ...publicPage, usedIn: { yours: [], others: 1 } };
    const requests = await stubPagesApi(page, {
      get: [{ json: { ...publicPage, usedIn: { yours: [], others: 0 } } }, { json: alexAdded }],
      visibility: answer({ othersLosing: 1 }),
    });
    await mount(<PageEditorHarness />, at);
    await page.getByLabel('What it is for').fill('Unsaved edit');
    await page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPrivate).click();

    await expect(page.getByRole('dialog')).toContainText(
      "It's in 1 playbook. 1 by other people lose it: the part shows as missing there, and their runs skip it.",
    );
    await expect(page.getByLabel('What it is for')).toHaveValue('Unsaved edit');
    expect(requests.filter((request) => request.call === 'get')).toHaveLength(2);
  });

  test('a failed re-read shows the server sentence and opens no dialog', async ({
    mount,
    page,
  }) => {
    const message = 'That page is gone.';
    await stubPagesApi(page, {
      get: [{ json: publicPage }, { status: 404, json: { error: 'not_found', message } }],
      visibility: answer({ othersLosing: 1 }),
    });
    await mount(<PageEditorHarness />, at);
    await page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPrivate).click();

    await expect(page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityError)).toHaveText(message);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('making it private with no other use applies without a dialog', async ({ mount, page }) => {
    const requests = await stubPagesApi(page, {
      get: [{ json: publicPage }, { json: publicPage }, { json: privatePage }],
      visibility: [answer({}), answer({ applied: true })],
    });
    await mount(<PageEditorHarness />, at);
    await page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPrivate).click();

    await expect(page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPrivate)).toBeChecked();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(visibilityBodies(requests)).toEqual([
      { visibility: 'private', confirm: false },
      { visibility: 'private', confirm: true },
    ]);
  });

  test('a refused switch shows the server sentence and stays where it was', async ({
    mount,
    page,
  }) => {
    const message = 'Only the owner can change this page. Duplicate it to make your own copy.';
    await stubPagesApi(page, {
      get: { json: publicPage },
      visibility: { status: 400, json: { error: 'not_owner', message } },
    });
    await mount(<PageEditorHarness />, at);
    await page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPrivate).click();

    await expect(page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityError)).toHaveText(message);
    await expect(page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPublic)).toBeChecked();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('screenshot: make private dialog', async ({ mount, page }) => {
    await stubPagesApi(page, {
      get: { json: publicPage },
      visibility: answer({
        othersLosing: 1,
        playbooksMadePrivate: [{ id: 'pbk_7Hq2xVm4Tn8K', name: 'Sprint review' }],
      }),
    });
    await mount(<PageEditorHarness />, at);
    await page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPrivate).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page).toHaveScreenshot('make-private-dialog.png');
  });

  test('screenshot: make public dialog', async ({ mount, page }) => {
    await stubPagesApi(page, {
      get: { json: privatePage },
      visibility: answer({ visibility: 'public' }),
    });
    await mount(<PageEditorHarness />, at);
    await page.getByTestId(PAGE_EDITOR_TEST_IDS.visibilityPublic).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page).toHaveScreenshot('make-public-dialog.png');
  });
});
