import { test, expect } from '@playwright/experimental-ct-react';
import { translationLogTalk } from '../../../../test-support/fixtures/translationLogTalk';
import { TalkTable } from './TalkTable';
import { TRANSLATION_LOG_TALK_TEST_IDS as IDS } from './testIds';

test('TranslationLogTalkPage_WhenLoaded_ShouldShowHeardCleanedAndEachLanguageInOrder', async ({
  mount,
  page,
}) => {
  await mount(<TalkTable view={translationLogTalk()} showModels={false} />);

  await expect(page.getByRole('columnheader')).toHaveText([
    '#',
    'Time',
    'Slide',
    'Heard',
    'Cleaned',
    '日本語',
    'ไทย',
  ]);
  const first = page.getByTestId(IDS.row).first();
  await expect(first.getByRole('cell')).toHaveText([
    '1',
    '00:00',
    '1',
    'so the road map has three themes',
    /^So the roadmap has three themes\./,
    'ロードマップには3つのテーマがあります。',
    'แผนงานมีสามหัวข้อ',
  ]);
});

test('TranslationLogTalkPage_WhenRevised_ShouldShowRevisedLine', async ({ mount, page }) => {
  await mount(<TalkTable view={translationLogTalk()} showModels={false} />);

  await expect(page.getByTestId(IDS.revised)).toHaveCount(1);
  await expect(page.getByTestId(IDS.revised)).toHaveText(
    'Revised: So, the roadmap has three themes.',
  );
});

test('TranslationLogTalkPage_WhenNotTranslated_ShouldShowOutcome', async ({ mount, page }) => {
  await mount(<TalkTable view={translationLogTalk()} showModels={false} />);

  await expect(page.getByTestId(IDS.row).nth(1).getByTestId(IDS.delivery).first()).toHaveText(
    'Not translated (unreachable)',
  );
});

test('TranslationLogTalkPage_WhenLineMissedALanguage_ShouldShowDash', async ({ mount, page }) => {
  await mount(<TalkTable view={translationLogTalk()} showModels={false} />);

  // Line 2 went to ja only, so its th cell is a dash.
  await expect(page.getByTestId(IDS.row).nth(1).getByTestId(IDS.delivery).nth(1)).toHaveText('—');
});

test('TranslationLogTalkPage_WhenTogglingModels_ShouldShowModelAndMs', async ({ mount, page }) => {
  const component = await mount(<TalkTable view={translationLogTalk()} showModels={false} />);
  await expect(page.getByTestId(IDS.deliveryModel)).toHaveCount(0);

  await component.update(<TalkTable view={translationLogTalk()} showModels />);

  const first = page.getByTestId(IDS.row).first();
  await expect(first.getByTestId(IDS.deliveryModel)).toHaveText([
    'hy-mt2-1.8b · 412 ms',
    'hy-mt2-1.8b · 388 ms',
  ]);
  await expect(first.getByTestId(IDS.cleanupOutcome)).toHaveText('cleaned');
});

test('TranslationLogTalkPage_WhenModelNull_ShouldShowAsHeardWithSendMs', async ({
  mount,
  page,
}) => {
  await mount(<TalkTable view={translationLogTalk()} showModels />);

  await expect(page.getByTestId(IDS.row).nth(1).getByTestId(IDS.deliveryModel)).toHaveText(
    'As heard · 2 ms send',
  );
});

test('TranslationLogTalkPage_WhenTextHasMarkup_ShouldShowItAsText', async ({ mount, page }) => {
  const view = translationLogTalk();
  view.lines[0].heard = '<b>hi</b>';

  await mount(<TalkTable view={view} showModels={false} />);

  await expect(page.getByTestId(IDS.heard).first()).toHaveText('<b>hi</b>');
  await expect(page.getByTestId(IDS.heard).first().locator('b')).toHaveCount(0);
});
