import { useState } from 'react';
import type { SlideCommentView } from './types';
import { editComment, deleteComment, resolveComment, rejectComment } from './api';
import { feedbackTestIds } from './testIds';

const STATUS_CLASSES: Record<string, string> = {
  open: 'bg-chip text-ink',
  resolved: 'bg-good-soft text-good-ink',
  rejected: 'text-ink-muted border border-edge bg-panel',
};

export function CommentCard({
  comment,
  isOwner,
  deckId,
  slideNumber,
  onChanged,
  onDeleted,
}: {
  comment: SlideCommentView;
  isOwner: boolean;
  deckId: string;
  slideNumber: number;
  onChanged: (updated: SlideCommentView) => void;
  onDeleted: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(comment.text);
  const [busy, setBusy] = useState(false);

  const handleSaveEdit = async () => {
    if (!editText.trim()) return;
    setBusy(true);
    try {
      const updated = await editComment(deckId, slideNumber, comment.id, editText.trim());
      onChanged(updated);
      setEditing(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteComment(deckId, slideNumber, comment.id);
      onDeleted(comment.id);
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async () => {
    setBusy(true);
    try {
      const updated = await resolveComment(deckId, slideNumber, comment.id);
      onChanged(updated);
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    setBusy(true);
    try {
      const updated = await rejectComment(deckId, slideNumber, comment.id);
      onChanged(updated);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-testid={feedbackTestIds.comment(comment.id)}
      className="grid gap-2 rounded-md border border-edge bg-panel p-3"
    >
      <div className="flex items-center gap-2">
        <span className="text-meta font-semibold text-ink">{comment.author}</span>
        <span
          className={`rounded-full px-1.5 text-xs font-semibold ${STATUS_CLASSES[comment.status] ?? STATUS_CLASSES.open}`}
        >
          {comment.status}
        </span>
        <span className="ml-auto text-meta text-ink-muted">
          {comment.createdAt}
          {comment.editedAt !== null && ' (edited)'}
        </span>
      </div>

      {editing ? (
        <div className="grid gap-2">
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            rows={3}
            disabled={busy}
            className="w-full resize-y rounded-md border border-edge bg-panel px-3 py-2 text-meta text-ink focus:border-accent focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSaveEdit}
              disabled={busy || !editText.trim()}
              className="rounded-md bg-accent px-3 py-1 text-meta font-medium text-panel disabled:opacity-50"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setEditText(comment.text);
              }}
              disabled={busy}
              className="rounded-md border border-edge px-3 py-1 text-meta text-ink disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className="text-meta text-ink">{comment.text}</p>
      )}

      {!editing && (
        <div className="flex gap-2">
          {comment.isOwn && comment.status === 'open' && (
            <>
              <button
                type="button"
                data-testid={feedbackTestIds.editButton(comment.id)}
                onClick={() => setEditing(true)}
                disabled={busy}
                className="text-meta text-accent disabled:opacity-50"
              >
                Edit
              </button>
              <button
                type="button"
                data-testid={feedbackTestIds.deleteButton(comment.id)}
                onClick={handleDelete}
                disabled={busy}
                className="text-meta text-bad disabled:opacity-50"
              >
                Delete
              </button>
            </>
          )}
          {isOwner && comment.status === 'open' && (
            <>
              <button
                type="button"
                data-testid={feedbackTestIds.resolveButton(comment.id)}
                onClick={handleResolve}
                disabled={busy}
                className="text-meta text-good-ink disabled:opacity-50"
              >
                Resolve
              </button>
              <button
                type="button"
                data-testid={feedbackTestIds.rejectButton(comment.id)}
                onClick={handleReject}
                disabled={busy}
                className="text-meta text-ink-muted disabled:opacity-50"
              >
                Reject
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
