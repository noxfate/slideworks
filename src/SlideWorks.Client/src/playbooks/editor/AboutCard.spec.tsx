import { PLAYBOOKS_TEST_IDS } from '../testIds';
import { test, expect } from '@playwright/experimental-ct-react';
import { playbookEditor } from '../../test-support/fixtures/playbooks';
import type { PlaybookEditorView } from '../types';
import { AboutCard } from './AboutCard';

const own: PlaybookEditorView = {
  ...playbookEditor,
  canEdit: true,
  owner: null,
  visibility: 'public',
  created: '9 Dec',
  lastEdit: '2 min ago, Claude via MCP',
};

test.describe('AboutCard', () => {
  test('shows the last edit by an agent', async ({ mount }) => {
    const card = await mount(<AboutCard view={own} />);
    await expect(card).toContainText('Owner');
    await expect(card).toContainText('You');
    await expect(card).toContainText('Visibility');
    await expect(card).toContainText('Public');
    await expect(card).toContainText('9 Dec');
    await expect(card).toContainText('2 min ago, Claude via MCP');
    await expect(card).toContainText('There are no versions.');
  });

  test("shows only the reader's own template state on a shared playbook", async ({ mount }) => {
    const card = await mount(<AboutCard view={playbookEditor} />);
    await expect(card).toContainText(playbookEditor.owner ?? '');
    await expect(card.getByTestId(PLAYBOOKS_TEST_IDS.aboutTemplateWarning)).toHaveText(
      "You can't use the template Team updates: it is not shared with you.",
    );
  });

  test('tells the owner when their own template cannot be used', async ({ mount }) => {
    const view = {
      ...own,
      template: { ref: 'tpl_x', name: 'Old look', usable: false, reason: 'archived' as const },
    };
    const card = await mount(<AboutCard view={view} />);
    await expect(card.getByTestId(PLAYBOOKS_TEST_IDS.aboutTemplateWarning)).toHaveText(
      "You can't use the template Old look: it is archived.",
    );
  });

  test('shows no warning when the template is fine', async ({ mount }) => {
    const view = { ...own, template: { ref: 'tpl_x', name: 'Plain', usable: true, reason: null } };
    const card = await mount(<AboutCard view={view} />);
    await expect(card.getByTestId(PLAYBOOKS_TEST_IDS.aboutTemplateWarning)).toHaveCount(0);
  });
});
