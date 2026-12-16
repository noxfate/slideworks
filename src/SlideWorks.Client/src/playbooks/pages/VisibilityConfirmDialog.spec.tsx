import { test, expect } from '@playwright/experimental-ct-react';
import { VisibilityConfirmDialog } from './VisibilityConfirmDialog';

const title = 'Make "ShipLean sprint data" private?';
const lines = [
  "It's in 3 playbooks. 1 by other people lose it: the part shows as missing there, and their runs skip it.",
  "Sprint review is public, and a public playbook can't use a private page, so it becomes private too.",
];

test.describe('VisibilityConfirmDialog', () => {
  test('VisibilityConfirmDialog confirms, cancels and shows busy', async ({ mount, page }) => {
    const calls: string[] = [];
    const component = await mount(
      <VisibilityConfirmDialog
        open
        title={title}
        lines={lines}
        confirmLabel="Make both private"
        busy={false}
        onConfirm={() => calls.push('confirm')}
        onCancel={() => calls.push('cancel')}
      />,
    );
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: title })).toBeVisible();
    for (const line of lines) await expect(dialog).toContainText(line);
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();

    await dialog.getByRole('button', { name: 'Make both private' }).click();
    expect(calls).toEqual(['confirm']);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    expect(calls).toEqual(['confirm', 'cancel']);
    await page.keyboard.press('Escape');
    expect(calls).toEqual(['confirm', 'cancel', 'cancel']);

    await component.update(
      <VisibilityConfirmDialog
        open
        title={title}
        lines={lines}
        confirmLabel="Make both private"
        busy
        onConfirm={() => calls.push('confirm')}
        onCancel={() => calls.push('cancel')}
      />,
    );
    await expect(dialog.getByRole('button', { name: 'Make both private' })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await page.keyboard.press('Escape');
    expect(calls).toEqual(['confirm', 'cancel', 'cancel']);
  });

  test('renders nothing while closed', async ({ mount, page }) => {
    await mount(
      <VisibilityConfirmDialog
        open={false}
        title={title}
        lines={[]}
        confirmLabel="Make private"
        busy={false}
        onConfirm={() => undefined}
        onCancel={() => undefined}
      />,
    );
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
