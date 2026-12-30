import { FeedbackComposer } from './FeedbackComposer';
import { FeedbackThreadRow } from './FeedbackThreadRow';
import { FEEDBACK_LIST_TEST_IDS, FEEDBACK_NEW_COMPOSER_TEST_IDS } from './testIds';
import type { FeedbackThread } from './useFeedback';

export type FeedbackThreadListProps = {
  threads: FeedbackThread[];
  canEdit: boolean;
  onCreate: (body: string) => void;
  onReply: (threadId: string, body: string) => void;
  onApprove: (threadId: string) => void;
  onReject: (threadId: string, reason?: string) => void;
  onReopen: (threadId: string) => void;
};

// One slide's feedback (SW-2070): its threads, each a FeedbackThreadRow, and the composer for a new top-level
// thread ("Leave feedback on this slide…"). Shows "No feedback yet." when there are none. Plain props only — no
// `useParams`, no page-level providers: both wave-1 panels (the deck page's author panel, the player's viewer
// panel) pick the threads for the slide they're showing and their own `canEdit` before rendering this.
export function FeedbackThreadList({
  threads,
  canEdit,
  onCreate,
  onReply,
  onApprove,
  onReject,
  onReopen,
}: FeedbackThreadListProps) {
  return (
    <section
      data-testid={FEEDBACK_LIST_TEST_IDS.list}
      aria-label="Feedback"
      className="grid gap-2.5"
    >
      {threads.length === 0 ? (
        <p
          data-testid={FEEDBACK_LIST_TEST_IDS.empty}
          className="py-1.5 text-[12.5px] text-ink-muted"
        >
          No feedback yet.
        </p>
      ) : (
        <ul data-testid={FEEDBACK_LIST_TEST_IDS.rows} className="grid gap-2">
          {threads.map((thread) => (
            <FeedbackThreadRow
              key={thread.id}
              thread={thread}
              canEdit={canEdit}
              onReply={onReply}
              onApprove={onApprove}
              onReject={onReject}
              onReopen={onReopen}
            />
          ))}
        </ul>
      )}
      <FeedbackComposer
        placeholder="Leave feedback on this slide…"
        submitLabel="Post"
        fieldTestId={FEEDBACK_NEW_COMPOSER_TEST_IDS.field}
        submitTestId={FEEDBACK_NEW_COMPOSER_TEST_IDS.submit}
        onSubmit={onCreate}
      />
    </section>
  );
}
