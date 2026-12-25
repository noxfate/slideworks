import { useState } from 'react';
import type { SlideCommentView } from './types';
import { addComment } from './api';
import { feedbackTestIds } from './testIds';

export function AddCommentForm({
  deckId,
  slideNumber,
  onAdded,
}: {
  deckId: string;
  slideNumber: number;
  onAdded: (comment: SlideCommentView) => void;
}) {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const comment = await addComment(deckId, slideNumber, text.trim());
      setText('');
      onAdded(comment);
    } catch {
      setError('Could not add comment. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form data-testid={feedbackTestIds.addForm} onSubmit={handleSubmit} className="grid gap-2">
      <textarea
        data-testid={feedbackTestIds.addInput}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add feedback…"
        rows={3}
        disabled={submitting}
        className="w-full resize-y rounded-md border border-edge bg-panel px-3 py-2 text-meta text-ink placeholder-ink-faint focus:border-accent focus:outline-none"
      />
      {error && (
        <p className="text-meta text-bad" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        data-testid={feedbackTestIds.submitButton}
        disabled={submitting || !text.trim()}
        className="justify-self-end rounded-md bg-accent px-3 py-1.5 text-meta font-medium text-panel disabled:opacity-50"
      >
        {submitting ? 'Adding…' : 'Add feedback'}
      </button>
    </form>
  );
}
