import { test, expect } from '@playwright/experimental-ct-react';
import { playbooks } from '../../test-support/fixtures/playbooks';
import { stubPlaybooksApi } from '../../test-support/stubPlaybooksApi';
import { PLAYBOOKS_TEST_IDS } from '../testIds';
import { NoticeBanner } from './NoticeBanner';

const notice = playbooks.notice!;

test.describe('NoticeBanner', () => {
  test('shows each line and Got it hides it after the server answers', async ({ mount, page }) => {
    const requests = await stubPlaybooksApi(page);
    await mount(<NoticeBanner notice={notice} />);
    await expect(page.getByTestId(PLAYBOOKS_TEST_IDS.noticeLine)).toHaveText(notice.lines);
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(page.getByTestId(PLAYBOOKS_TEST_IDS.notice)).toHaveCount(0);
    expect(requests.filter((r) => r.call === 'dismissNotice')).toHaveLength(1);
  });

  test('a network failure keeps the notice and says why', async ({ mount, page }) => {
    await stubPlaybooksApi(page, { dismissNotice: 'network-down' });
    await mount(<NoticeBanner notice={notice} />);
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(page.getByTestId(PLAYBOOKS_TEST_IDS.noticeError)).toHaveText(
      "Can't reach SlideWorks.",
    );
    await expect(page.getByTestId(PLAYBOOKS_TEST_IDS.noticeLine)).toHaveCount(notice.lines.length);
  });
});
