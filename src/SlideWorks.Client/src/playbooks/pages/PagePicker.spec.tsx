import { test, expect } from '@playwright/experimental-ct-react';
import { pageEditor, pages } from '../../test-support/fixtures/pages';
import { stubPagesApi } from '../../test-support/stubPagesApi';
import { PagePicker } from './PagePicker';
import { PICKER_TEST_IDS } from './picker/testIds';
import type { PageRowView } from './types';

const mine = pages.pages.filter((row) => row.owner === null);
const theirs = pages.pages.filter((row) => row.owner !== null);
const taken = pages.pages[0];

// What the server answers for a row: its own name, owner and visibility, with a text as long as the row says.
const releasesText =
  '## Releases and incidents\n- Use the analytics MCP for the dates in **from** and **to**.\n- List each release and incident by date.\n- If the MCP is down, say so and ask for the list.';
const previewOf = (row: PageRowView, text: string) => ({
  json: {
    ...pageEditor,
    id: row.id,
    name: row.name,
    shortName: row.shortName,
    purpose: row.purpose,
    owner: row.owner,
    visibility: row.visibility,
    text,
  },
});

test.describe('PagePicker', () => {
  test("picker searches and shows the server's rows", async ({ mount, page }) => {
    const requests = await stubPagesApi(page);
    await mount(
      <PagePicker
        open
        playbookName="Sprint review"
        inPlaybook={[]}
        onPick={() => {}}
        onClose={() => {}}
      />,
    );
    const list = page.getByTestId(PICKER_TEST_IDS.list);
    for (const row of pages.pages)
      await expect(list.getByTestId(PICKER_TEST_IDS.row(row.id))).toContainText(row.name);
    await expect(list.getByRole('region', { name: 'Yours' }).getByRole('listitem')).toHaveCount(
      mine.length,
    );
    await expect(list.getByRole('region', { name: 'Public' }).getByRole('listitem')).toHaveCount(
      theirs.length,
    );

    await page.getByTestId(PICKER_TEST_IDS.tabYours).click();
    await expect
      .poll(() => requests.filter((r) => r.call === 'list').at(-1)?.query)
      .toEqual({ scope: 'yours' });
    await page.getByTestId(PICKER_TEST_IDS.search).fill('incident');
    await expect
      .poll(() => requests.filter((r) => r.call === 'list').at(-1)?.query)
      .toEqual({ scope: 'yours', q: 'incident' });
  });

  test('picker shows no match and load more', async ({ mount, page }) => {
    const first = { json: { pages: [pages.pages[0]], nextCursor: 'c2' } };
    const second = { json: { pages: [pages.pages[1]], nextCursor: null } };
    const requests = await stubPagesApi(page, { list: [first, second] });
    await mount(
      <PagePicker
        open
        playbookName="Sprint review"
        inPlaybook={[]}
        onPick={() => {}}
        onClose={() => {}}
      />,
    );
    await page.getByTestId(PICKER_TEST_IDS.loadMore).click();
    await expect(page.getByTestId(PICKER_TEST_IDS.row(pages.pages[1].id))).toBeVisible();
    await expect(page.getByTestId(PICKER_TEST_IDS.row(pages.pages[0].id))).toBeVisible();
    await expect(page.getByTestId(PICKER_TEST_IDS.loadMore)).toHaveCount(0);
    expect(requests.filter((r) => r.call === 'list').at(-1)?.query).toEqual({
      scope: 'all',
      cursor: 'c2',
    });
  });

  test('picker says when nothing matches', async ({ mount, page }) => {
    await stubPagesApi(page, { list: { json: { pages: [], nextCursor: null } } });
    await mount(
      <PagePicker
        open
        playbookName="Sprint review"
        inPlaybook={[]}
        onPick={() => {}}
        onClose={() => {}}
      />,
    );
    await page.getByTestId(PICKER_TEST_IDS.search).fill('zzz');
    await expect(page.getByTestId(PICKER_TEST_IDS.empty)).toHaveText('No pages match “zzz”.');
  });

  test('selecting a page previews its text', async ({ mount, page }) => {
    const row = theirs[0];
    const requests = await stubPagesApi(page, {
      get: { json: { ...pageEditor, name: row.name, text: '## Hello\n- plain <b>text</b>' } },
    });
    await mount(
      <PagePicker
        open
        playbookName="Sprint review"
        inPlaybook={[]}
        onPick={() => {}}
        onClose={() => {}}
      />,
    );
    await expect(page.getByTestId(PICKER_TEST_IDS.add)).toBeDisabled();
    await page.getByTestId(PICKER_TEST_IDS.row(row.id)).click();
    await expect(page.getByTestId(PICKER_TEST_IDS.previewText)).toHaveText(
      '## Hello\n- plain <b>text</b>',
    );
    expect(requests.filter((r) => r.call === 'get').map((r) => r.id)).toEqual([row.id]);
  });

  test('a page already in the playbook says so and can be added again', async ({ mount, page }) => {
    await stubPagesApi(page);
    const picked: PageRowView[] = [];
    await mount(
      <PagePicker
        open
        playbookName="Sprint review"
        inPlaybook={[taken.id]}
        onPick={(r) => picked.push(r)}
        onClose={() => {}}
      />,
    );
    const row = page.getByTestId(PICKER_TEST_IDS.row(taken.id));
    await expect(row.getByTestId(PICKER_TEST_IDS.inPlaybook)).toHaveText('In this playbook');
    await expect(page.getByTestId(PICKER_TEST_IDS.inPlaybook)).toHaveCount(1);
    await row.click();
    await page.getByTestId(PICKER_TEST_IDS.add).click();
    expect(picked.map((r) => r.id)).toEqual([taken.id]);
  });

  test('add calls onPick and closes', async ({ mount, page }) => {
    await stubPagesApi(page);
    const calls: string[] = [];
    await mount(
      <PagePicker
        open
        playbookName="Sprint review"
        inPlaybook={[]}
        onPick={(r) => calls.push(`pick ${r.id}`)}
        onClose={() => calls.push('close')}
      />,
    );
    await page.getByTestId(PICKER_TEST_IDS.row(theirs[0].id)).click();
    await page.getByTestId(PICKER_TEST_IDS.add).click();
    expect(calls).toEqual([`pick ${theirs[0].id}`, 'close']);
  });

  test('escape closes without picking', async ({ mount, page }) => {
    await stubPagesApi(page);
    const calls: string[] = [];
    await mount(
      <PagePicker
        open
        playbookName="Sprint review"
        inPlaybook={[]}
        onPick={() => calls.push('pick')}
        onClose={() => calls.push('close')}
      />,
    );
    await page.getByTestId(PICKER_TEST_IDS.row(theirs[0].id)).click();
    await page.keyboard.press('Escape');
    expect(calls).toEqual(['close']);
    await page.getByTestId(PICKER_TEST_IDS.cancel).click();
    expect(calls).toEqual(['close', 'close']);
  });

  test('screenshot: page picker', async ({ mount, page }) => {
    const selected = theirs[1];
    expect(releasesText.length).toBe(selected.length);
    await stubPagesApi(page, { get: previewOf(selected, releasesText) });
    await page.setViewportSize({ width: 1100, height: 760 });
    await mount(
      <PagePicker
        open
        playbookName="Sprint review"
        inPlaybook={[taken.id]}
        onPick={() => {}}
        onClose={() => {}}
      />,
    );
    await page.getByTestId(PICKER_TEST_IDS.row(selected.id)).click();
    await expect(page.getByTestId(PICKER_TEST_IDS.previewText)).toHaveText(releasesText);
    const preview = page.getByTestId(PICKER_TEST_IDS.preview);
    await expect(preview).toContainText(selected.name);
    await expect(preview).toContainText(`By ${selected.owner}`);
    await expect(preview).toContainText(`${selected.length} characters`);
    await expect(page.getByTestId('page-picker')).toHaveScreenshot('page-picker.png');
  });

  test('add stays off while the page text loads and after it fails', async ({ mount, page }) => {
    await stubPagesApi(page);
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    await page.route(`**/api/pages/${theirs[0].id}`, async (route) => {
      await gate;
      await route.fulfill({ status: 404, json: { error: 'not_found', message: 'Not found.' } });
    });
    await mount(
      <PagePicker
        open
        playbookName="Sprint review"
        inPlaybook={[]}
        onPick={() => {}}
        onClose={() => {}}
      />,
    );
    await page.getByTestId(PICKER_TEST_IDS.row(theirs[0].id)).click();
    await expect(page.getByTestId(PICKER_TEST_IDS.add)).toBeDisabled();
    release();
    await expect(page.getByTestId(PICKER_TEST_IDS.previewError)).toContainText(
      "This page isn't there for you any more.",
    );
    await expect(page.getByTestId(PICKER_TEST_IDS.add)).toBeDisabled();
  });

  test('search waits 300 ms after the last key', async ({ mount, page }) => {
    await page.clock.install();
    const requests = await stubPagesApi(page);
    await mount(
      <PagePicker
        open
        playbookName="Sprint review"
        inPlaybook={[]}
        onPick={() => {}}
        onClose={() => {}}
      />,
    );
    const lists = () => requests.filter((r) => r.call === 'list');
    await expect.poll(() => lists().length).toBe(1);
    await page.getByTestId(PICKER_TEST_IDS.search).fill('inc');
    await page.clock.runFor(299);
    expect(lists()).toHaveLength(1);
    await page.clock.runFor(1);
    await expect
      .poll(() => lists().map((r) => r.query))
      .toEqual([{ scope: 'all' }, { scope: 'all', q: 'inc' }]);
  });
});
