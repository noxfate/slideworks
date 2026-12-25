import { test, expect } from '@playwright/experimental-ct-react';
import { stubApi } from '../test-support/stubApi';
import { stubDeckHub } from '../test-support/stubDeckHub';
import { FeedbackPanel } from './FeedbackPanel';
import { feedbackTestIds } from './testIds';
import type { DeckFeedbackView } from './types';

const DECK_ID = 'testdeck0001';
const SLIDE_NUMBER = 1;

const feedbackWithComment: DeckFeedbackView = {
  slides: [
    {
      number: 1,
      comments: [
        {
          id: 'cmt-1',
          author: 'Sam',
          isOwn: false,
          text: 'This slide needs more context.',
          status: 'open',
          createdAt: '2 minutes ago',
          editedAt: null,
        },
      ],
    },
  ],
};

const emptyFeedback: DeckFeedbackView = { slides: [] };

test('renders existing comments from stub response', async ({ mount, page }) => {
  await stubDeckHub(page);
  await stubApi(page, {
    [`/api/decks/${DECK_ID}/feedback`]: { json: feedbackWithComment },
  });
  await mount(
    <FeedbackPanel deckId={DECK_ID} slideNumber={SLIDE_NUMBER} canEdit={false} isOwner={false} />,
  );
  await expect(page.getByText('This slide needs more context.')).toBeVisible();
  await expect(page.getByText('Sam')).toBeVisible();
});

test('shows add form when canEdit is true', async ({ mount, page }) => {
  await stubDeckHub(page);
  await stubApi(page, {
    [`/api/decks/${DECK_ID}/feedback`]: { json: emptyFeedback },
  });
  await mount(
    <FeedbackPanel deckId={DECK_ID} slideNumber={SLIDE_NUMBER} canEdit={true} isOwner={false} />,
  );
  await expect(page.getByTestId(feedbackTestIds.addForm)).toBeVisible();
});

test('hides add form when canEdit is false', async ({ mount, page }) => {
  await stubDeckHub(page);
  await stubApi(page, {
    [`/api/decks/${DECK_ID}/feedback`]: { json: emptyFeedback },
  });
  await mount(
    <FeedbackPanel deckId={DECK_ID} slideNumber={SLIDE_NUMBER} canEdit={false} isOwner={false} />,
  );
  await expect(page.getByTestId(feedbackTestIds.addForm)).not.toBeVisible();
});
