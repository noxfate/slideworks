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
  'rounded-md px-2.5 py-1 text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8ea5ff]';
const PRIMARY_ACTION_CLASS = `${ACTION_CLASS} bg-[#2f5bea] text-white hover:bg-[#3b67f0]`;
const QUIET_ACTION_CLASS = `${ACTION_CLASS} bg-white/[0.07] text-[#e2e8f0] hover:bg-white/[0.12]`;
const DANGER_ACTION_CLASS = `${ACTION_CLASS} bg-[#c0362c] text-white hover:bg-[#d4423a]`;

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
      className="grid gap-2 rounded-lg border border-[#1f2937] bg-white/[0.03] p-3"
    >
      <p
        data-testid={feedbackThreadAuthorTestId(thread.id)}
        className="text-[11px] font-semibold text-[#94a3b8]"
      >
        {thread.authorName}
        {thread.byAgent && (
          <span className="ml-1.5 rounded-[4px] bg-white/[0.08] px-1.5 py-0.5 text-[9.5px] font-bold tracking-[0.05em] text-[#c7d2fe] uppercase">
            Agent
          </span>
        )}
        <span className="ml-1.5 font-normal text-[#64748b] normal-case">{thread.atLabel}</span>
      </p>
      <p
        data-testid={feedbackThreadBodyTestId(thread.id)}
        className="text-[12.5px] [overflow-wrap:anywhere] text-[#f1f5f9]"
      >
        {thread.body}
      </p>

      {thread.resolved ? (
        <div
          data-testid={feedbackThreadStatusTestId(thread.id)}
          className="flex items-center gap-2 text-[11px] text-[#94a3b8]"
        >
          <span className="rounded-[4px] bg-white/[0.08] px-1.5 py-0.5 font-semibold tracking-[0.05em] text-[#86efac] uppercase">
            Resolved
          </span>
          <button
            type="button"
            data-testid={feedbackThreadReopenTestId(thread.id)}
            aria-label={`Reopen: ${thread.body}`}
            onClick={() => onReopen(thread.id)}
            className="font-semibold text-[#8ea5ff] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8ea5ff]"
          >
            Reopen
          </button>
        </div>
      ) : thread.approvalStatus === 'pending' ? (
        <div
          data-testid={feedbackThreadStatusTestId(thread.id)}
          className="grid gap-1.5 text-[11px] text-[#94a3b8]"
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
                className="rounded-md border border-[#1f2937] bg-white/[0.04] px-2 py-1 text-[11.5px] text-[#f1f5f9] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8ea5ff]"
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
          className="text-[11px] text-[#94a3b8]"
        >
          {thread.rejectionReason === null ? 'Not taken' : `Not taken: ${thread.rejectionReason}`}
        </p>
      ) : null}

      {thread.replies.length > 0 && (
        <ul
          data-testid={feedbackThreadRepliesTestId(thread.id)}
          className="grid gap-1.5 border-t border-[#1f2937] pt-2"
        >
          {thread.replies.map((reply) => (
            <li key={reply.id} data-testid={feedbackReplyTestId(reply.id)} className="grid gap-0.5">
              <p className="text-[11px] font-semibold text-[#94a3b8]">
                {reply.authorName}{' '}
                <span className="font-normal text-[#64748b]">{reply.atLabel}</span>
              </p>
              <p className="text-[12px] [overflow-wrap:anywhere] text-[#f1f5f9]">{reply.body}</p>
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
