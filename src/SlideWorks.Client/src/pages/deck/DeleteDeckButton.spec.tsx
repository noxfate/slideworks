import { test, expect } from '@playwright/experimental-ct-react';
import { LocationProbe } from '../../test-support/LocationProbe';
import { NavigationTypeProbe } from '../../test-support/NavigationTypeProbe';
import { DeleteDeckButton } from './DeleteDeckButton';

const id = 'DeleteDeck01';
const title = 'Team planning';
const path = `/api/decks/${id}`;
const at = { hooksConfig: { route: `/decks/${id}` } };

const subject = (deckId = id) => (
  <LocationProbe>
    <NavigationTypeProbe />
    <DeleteDeckButton key={deckId} id={deckId} title={title} />
  </LocationProbe>
);

test('DeleteDeckButton_WhenCancelledOrEscaped_ShouldRestoreFocusWithoutRequest', async ({
  mount,
  page,
}) => {
  const requests: string[] = [];
  await page.route('**/api/decks/**', async (route) => {
    requests.push(route.request().method());
    await route.fulfill({ status: 204 });
  });
  await mount(subject(), at);
  const trigger = page.getByTestId('deck-delete');
  await expect(trigger).toHaveAccessibleName('Delete deck "Team planning"');
  await trigger.click();

  const dialog = page.getByRole('dialog', { name: 'Delete "Team planning"?' });
  const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true });
  const confirm = page.getByTestId('deck-delete-confirm');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('removed for everyone');
  await expect(dialog).toContainText('shared links will stop working');
  await expect(dialog).toContainText('cannot restore it through the app');
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(confirm).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(cancel).toBeFocused();
  await cancel.click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(page.getByTestId('location')).toHaveText(`/decks/${id}`);
  expect(requests).toEqual([]);
});

test('DeleteDeckButton_WhenConfirmed_ShouldSendConfirmationAndReplaceWithDeckList', async ({
  mount,
  page,
}) => {
  const requests: { method: string; path: string; body: unknown; contentType: string }[] = [];
  await page.route(`**${path}`, async (route) => {
    const request = route.request();
    requests.push({
      method: request.method(),
      path: new URL(request.url()).pathname,
      body: request.postDataJSON(),
      contentType: request.headers()['content-type'],
    });
    await route.fulfill({ status: 204 });
  });
  await mount(subject(), at);
  await page.getByTestId('deck-delete').click();
  await expect(page.getByTestId('deck-delete-confirm')).toHaveAccessibleName(
    'Delete deck "Team planning"',
  );
  await page.getByTestId('deck-delete-confirm').click();

  await expect(page.getByTestId('location')).toHaveText('/decks');
  await expect(page.getByTestId('navigation-type')).toHaveText('REPLACE');
  expect(requests).toEqual([
    {
      method: 'DELETE',
      path: '/api/decks/DeleteDeck01',
      body: { confirmed: true },
      contentType: 'application/json',
    },
  ]);
});

test('DeleteDeckButton_WhenPending_ShouldBlockDuplicateSubmissionsAndClosing', async ({
  mount,
  page,
}) => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requests: unknown[] = [];
  await page.route(`**${path}`, async (route) => {
    requests.push(route.request().postDataJSON());
    await gate;
    await route.fulfill({ status: 204 });
  });
  await mount(subject(), at);
  await page.getByTestId('deck-delete').click();
  const confirm = page.getByTestId('deck-delete-confirm');
  const dialog = page.getByRole('dialog');
  const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true });

  try {
    await confirm.evaluate((button) => {
      button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await expect(confirm).toBeDisabled();
    await expect(confirm).toHaveText('Deleting…');
    await expect(cancel).toBeDisabled();
    await expect.poll(() => requests.length).toBe(1);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await cancel.dispatchEvent('click');
    await confirm.dispatchEvent('click');
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('location')).toHaveText(`/decks/${id}`);
  } finally {
    release();
  }

  await expect(page.getByTestId('location')).toHaveText('/decks');
  expect(requests).toEqual([{ confirmed: true }]);
});

test('DeleteDeckButton_WhenServerFails_ShouldKeepErrorInDialogAndAllowRetry', async ({
  mount,
  page,
}) => {
  const requests: unknown[] = [];
  await page.route(`**${path}`, async (route) => {
    requests.push(route.request().postDataJSON());
    if (requests.length === 1) {
      await route.fulfill({
        status: 500,
        json: { error: 'delete_failed', message: "The deck couldn't be deleted. Try again." },
      });
    } else {
      await route.fulfill({ status: 204 });
    }
  });
  await mount(subject(), at);
  await page.getByTestId('deck-delete').click();
  await page.getByTestId('deck-delete-confirm').click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('alert')).toHaveText("The deck couldn't be deleted. Try again.");
  await expect(page.getByTestId('location')).toHaveText(`/decks/${id}`);
  await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeEnabled();
  await expect(page.getByTestId('deck-delete-confirm')).toBeEnabled();
  await page.getByTestId('deck-delete-confirm').click();

  await expect(page.getByTestId('location')).toHaveText('/decks');
  await expect(page.getByTestId('navigation-type')).toHaveText('REPLACE');
  expect(requests).toEqual([{ confirmed: true }, { confirmed: true }]);
});

test('DeleteDeckButton_WhenDeckChangesBeforeCompletion_ShouldNotNavigateAwayFromNewDeck', async ({
  mount,
  page,
}) => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let oldAnswered = false;
  await page.route(`**${path}`, async (route) => {
    await gate;
    await route.fulfill({ status: 204 });
    oldAnswered = true;
  });
  await page.route('**/api/decks/OtherDeck02', (route) =>
    route.fulfill({ status: 500, json: { error: "The new deck couldn't be deleted." } }),
  );
  const component = await mount(subject(), at);
  await page.getByTestId('deck-delete').click();
  const sent = page.waitForRequest(`**${path}`);
  await page.getByTestId('deck-delete-confirm').click();
  await sent;

  try {
    await component.update(subject('OtherDeck02'));
    await page.getByTestId('deck-delete').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByTestId('deck-delete-confirm')).toBeEnabled();
  } finally {
    release();
  }

  await expect.poll(() => oldAnswered).toBe(true);
  await page.getByTestId('deck-delete-confirm').click();
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText(
    "The new deck couldn't be deleted.",
  );
  await expect(page.getByTestId('location')).toHaveText(`/decks/${id}`);
  await expect(page.getByTestId('navigation-type')).toHaveText('POP');
});
