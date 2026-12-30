import { useState } from 'react';
import { FeedbackComposer } from './FeedbackComposer';
import {
  feedbackReplyComposerTestIds,
  feedbackReplyTestId,
  feedbackThreadApproveTestId,
  feedbackThreadAuthorTestId,
  feedbackThreadBodyTestId,
  feedbackThreadRejectCancelTestId,
  feedbackThreadRejectConfirmTestId,
  feedbackThreadRejectReasonTestId,
  feedbackThreadRejectTestId,
  feedbackThreadReopenTestId,
  feedbackThreadRepliesTestId,
  feedbackThreadRowTestId,
  feedbackThreadStatusTestId,
} from './testIds';
import type { FeedbackThread } from './useFeedback';

export type FeedbackThreadRowProps = {
  thread: FeedbackThread;
  // Whether the person viewing can edit the deck: only gates Approve/Reject (D5 lets anyone who can comment
  // reopen a resolved thread, so Reopen is never gated here).
  canEdit: boolean;
  onReply: (threadId: string, body: string) => void;
  onApprove: (threadId: string) => void;
  onReject: (threadId: string, reason?: string) => void;
  onReopen: (threadId: string) => void;
};

const ACTION_CLASS =
  'rounded-md px-2.5 py-1 text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';
const PRIMARY_ACTION_CLASS = `${ACTION_CLASS} bg-accent text-white hover:bg-accent/85`;
const QUIET_ACTION_CLASS = `${ACTION_CLASS} bg-panel-2 text-ink hover:bg-edge`;
const DANGER_ACTION_CLASS = `${ACTION_CLASS} bg-bad text-white hover:bg-bad/85`;

// Marks what the author's agent wrote, so its answers are never taken for a person's.
function AgentTag() {
  return (
    <span className="ml-1.5 rounded-[4px] bg-accent-soft px-1.5 py-0.5 text-[9.5px] font-bold tracking-[0.05em] text-accent-dark uppercase">
      Agent
    </span>
  );
}

// One top-level thread in the list (SW-2070): its author and body, the pending/rejected/resolved status, the
// approve/reject row (only while canEdit and the thread is pending), a reopen action on a resolved thread (anyone,
// per D5), its replies and its own reply composer ("Reply…"). Reject opens an inline, optional reason field; Cancel
// closes it without rejecting.
export function FeedbackThreadRow({
  thread,
  canEdit,
  onReply,
  onApprove,
  onReject,
  onReopen,
}: FeedbackThreadRowProps) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const replyIds = feedbackReplyComposerTestIds(thread.id);

  const cancelReject = () => {
    setRejecting(false);
    setReason('');
  };

  const confirmReject = () => {
    const trimmed = reason.trim();
    onReject(thread.id, trimmed === '' ? undefined : trimmed);
    cancelReject();
  };

  return (
    <li
      data-testid={feedbackThreadRowTestId(thread.id)}
      className="grid gap-2 rounded-lg border border-edge-strong bg-panel p-3"
    >
      <p
        data-testid={feedbackThreadAuthorTestId(thread.id)}
        className="text-[11px] font-semibold text-ink-muted"
      >
        {thread.authorName}
        {thread.byAgent && <AgentTag />}
        <span className="ml-1.5 font-normal text-ink-muted normal-case">{thread.atLabel}</span>
      </p>
      <p
        data-testid={feedbackThreadBodyTestId(thread.id)}
        className="text-[12.5px] [overflow-wrap:anywhere] text-ink"
      >
        {thread.body}
      </p>

      {thread.resolved ? (
        <div
          data-testid={feedbackThreadStatusTestId(thread.id)}
          className="flex items-center gap-2 text-[11px] text-ink-muted"
        >
          <span className="rounded-[4px] bg-ok-soft px-1.5 py-0.5 font-semibold tracking-[0.05em] text-ok uppercase">
            Resolved
          </span>
          <button
            type="button"
            data-testid={feedbackThreadReopenTestId(thread.id)}
            aria-label={`Reopen: ${thread.body}`}
            onClick={() => onReopen(thread.id)}
            className="font-semibold text-accent-dark focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          >
            Reopen
          </button>
        </div>
      ) : thread.approvalStatus === 'pending' ? (
        <div
          data-testid={feedbackThreadStatusTestId(thread.id)}
          className="grid gap-1.5 text-[11px] text-ink-muted"
        >
          <span>Waiting for approval</span>
          {canEdit && !rejecting && (
            <div className="flex gap-1.5">
              <button
                type="button"
                data-testid={feedbackThreadApproveTestId(thread.id)}
                aria-label={`Approve: ${thread.body}`}
                onClick={() => onApprove(thread.id)}
                className={PRIMARY_ACTION_CLASS}
              >
                Approve
              </button>
              <button
                type="button"
                data-testid={feedbackThreadRejectTestId(thread.id)}
                aria-label={`Reject: ${thread.body}`}
                onClick={() => setRejecting(true)}
                className={QUIET_ACTION_CLASS}
              >
                Reject
              </button>
            </div>
          )}
          {canEdit && rejecting && (
            <div className="grid gap-1.5">
              <input
                type="text"
                data-testid={feedbackThreadRejectReasonTestId(thread.id)}
                aria-label="Reason (optional)"
                placeholder="Reason (optional)"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="rounded-md border border-edge-strong bg-panel px-2 py-1 text-[11.5px] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
              />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  data-testid={feedbackThreadRejectConfirmTestId(thread.id)}
                  onClick={confirmReject}
                  className={DANGER_ACTION_CLASS}
                >
                  Reject
                </button>
                <button
                  type="button"
                  data-testid={feedbackThreadRejectCancelTestId(thread.id)}
                  onClick={cancelReject}
                  className={QUIET_ACTION_CLASS}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      ) : thread.approvalStatus === 'rejected' ? (
        <p
          data-testid={feedbackThreadStatusTestId(thread.id)}
          className="text-[11px] text-ink-muted"
        >
          {thread.rejectionReason === null ? 'Not taken' : `Not taken: ${thread.rejectionReason}`}
        </p>
      ) : null}

      {thread.replies.length > 0 && (
        <ul
          data-testid={feedbackThreadRepliesTestId(thread.id)}
          className="grid gap-1.5 border-t border-edge-strong pt-2"
        >
          {thread.replies.map((reply) => (
            <li key={reply.id} data-testid={feedbackReplyTestId(reply.id)} className="grid gap-0.5">
              <p className="text-[11px] font-semibold text-ink-muted">
                {reply.authorName}
                {reply.byAgent && <AgentTag />}
                <span className="ml-1.5 font-normal text-ink-muted">{reply.atLabel}</span>
              </p>
              <p className="text-[12px] [overflow-wrap:anywhere] text-ink">{reply.body}</p>
            </li>
          ))}
        </ul>
      )}

      <FeedbackComposer
        placeholder="Reply…"
        submitLabel="Reply"
        fieldTestId={replyIds.field}
        submitTestId={replyIds.submit}
        onSubmit={(body) => onReply(thread.id, body)}
      />
    </li>
  );
}
