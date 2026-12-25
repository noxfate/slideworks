import { test, expect } from '@playwright/experimental-ct-react';
import { CommentCard } from './CommentCard';
import { feedbackTestIds } from './testIds';
import type { SlideCommentView } from './types';

const COMMENT_ID = 'cmt-abc';

const makeComment = (overrides: Partial<SlideCommentView> = {}): SlideCommentView => ({
  id: COMMENT_ID,
  author: 'Sam',
  isOwn: false,
  text: 'Fix the alignment here.',
  status: 'open',
  createdAt: '5 minutes ago',
  editedAt: null,
  ...overrides,
});

test('shows resolve and reject buttons when isOwner and status is open', async ({
  mount,
  page,
}) => {
  await mount(
    <CommentCard
      comment={makeComment()}
      isOwner={true}
      deckId="deck1"
      slideNumber={1}
      onChanged={() => {}}
      onDeleted={() => {}}
    />,
  );
  await expect(page.getByTestId(feedbackTestIds.resolveButton(COMMENT_ID))).toBeVisible();
  await expect(page.getByTestId(feedbackTestIds.rejectButton(COMMENT_ID))).toBeVisible();
});

test('shows edit and delete buttons when isOwn and status is open', async ({ mount, page }) => {
  await mount(
    <CommentCard
      comment={makeComment({ isOwn: true })}
      isOwner={false}
      deckId="deck1"
      slideNumber={1}
      onChanged={() => {}}
      onDeleted={() => {}}
    />,
  );
  await expect(page.getByTestId(feedbackTestIds.editButton(COMMENT_ID))).toBeVisible();
  await expect(page.getByTestId(feedbackTestIds.deleteButton(COMMENT_ID))).toBeVisible();
});

test('shows no owner buttons when isOwner is false and not own', async ({ mount, page }) => {
  await mount(
    <CommentCard
      comment={makeComment()}
      isOwner={false}
      deckId="deck1"
      slideNumber={1}
      onChanged={() => {}}
      onDeleted={() => {}}
    />,
  );
  await expect(page.getByTestId(feedbackTestIds.resolveButton(COMMENT_ID))).not.toBeVisible();
  await expect(page.getByTestId(feedbackTestIds.rejectButton(COMMENT_ID))).not.toBeVisible();
  await expect(page.getByTestId(feedbackTestIds.editButton(COMMENT_ID))).not.toBeVisible();
  await expect(page.getByTestId(feedbackTestIds.deleteButton(COMMENT_ID))).not.toBeVisible();
});
