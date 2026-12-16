import { test, expect } from '@playwright/experimental-ct-react';
import { LocationProbe } from '../test-support/LocationProbe';
import { PlaybooksLayout } from './PlaybooksLayout';

const layout = (
  <LocationProbe>
    <PlaybooksLayout />
  </LocationProbe>
);

test.describe('PlaybooksLayout', () => {
  test('tabs mark the current one', async ({ mount, page }) => {
    await mount(layout, { hooksConfig: { route: '/playbooks' } });
    const playbooks = page.getByRole('link', { name: 'Playbooks' });
    const pages = page.getByRole('link', { name: 'Pages' });

    await expect(playbooks).toHaveAttribute('aria-current', 'page');
    await expect(pages).not.toHaveAttribute('aria-current', 'page');

    await pages.click();
    await expect(page.getByTestId('location')).toHaveText('/playbooks/pages');
    await expect(pages).toHaveAttribute('aria-current', 'page');
    await expect(playbooks).not.toHaveAttribute('aria-current', 'page');

    await playbooks.click();
    await expect(page.getByTestId('location')).toHaveText('/playbooks');
    await expect(playbooks).toHaveAttribute('aria-current', 'page');
  });
});
