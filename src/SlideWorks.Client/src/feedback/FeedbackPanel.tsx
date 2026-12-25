import { useCallback, useEffect, useState } from 'react';
import type { SlideCommentView } from './types';
import { getFeedback } from './api';
import { useDeckRealtime } from '../realtime/useDeckRealtime';
import type { DeckEvent } from '../realtime/deckEvents';
import { AddCommentForm } from './AddCommentForm';
import { CommentCard } from './CommentCard';
import { feedbackTestIds } from './testIds';

export function FeedbackPanel({
  deckId,
  slideNumber,
  canEdit,
  isOwner,
}: {
  deckId: string;
  slideNumber: number;
  canEdit: boolean;
  isOwner: boolean;
}) {
  const [comments, setComments] = useState<SlideCommentView[]>([]);

  const load = useCallback(() => {
    void getFeedback(deckId).then((view) => {
      const group = view.slides.find((s) => s.number === slideNumber);
      setComments(group?.comments ?? []);
    });
  }, [deckId, slideNumber]);

  useEffect(() => {
    load();
  }, [load]);

  const onEvent = useCallback(
    (event: DeckEvent) => {
      if (event.type === 'deckChanged' && event.deckId === deckId) load();
    },
    [deckId, load],
  );

  useDeckRealtime(deckId, onEvent, load);

  const handleAdded = (comment: SlideCommentView) => {
    setComments((prev) => [...prev, comment]);
  };

  const handleChanged = (updated: SlideCommentView) => {
    setComments((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleDeleted = (id: string) => {
    setComments((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <div data-testid={feedbackTestIds.panel} className="grid gap-3">
      <h4 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">Feedback</h4>
      {comments.length === 0 && (
        <p className="text-meta text-ink-faint">No feedback on this slide.</p>
      )}
      {comments.map((comment) => (
        <CommentCard
          key={comment.id}
          comment={comment}
          isOwner={isOwner}
          deckId={deckId}
          slideNumber={slideNumber}
          onChanged={handleChanged}
          onDeleted={handleDeleted}
        />
      ))}
      {canEdit && (
        <AddCommentForm deckId={deckId} slideNumber={slideNumber} onAdded={handleAdded} />
      )}
    </div>
  );
}
