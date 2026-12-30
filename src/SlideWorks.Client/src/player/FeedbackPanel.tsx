import { FeedbackThreadList } from '../feedback/FeedbackThreadList';
import { useFeedback } from '../feedback/useFeedback';

// The shared feedback parts take the app's colour tokens, which are for the light deck page. The player is always dark,
// so its panel gives the same tokens dark values.
const DARK_TOKENS = [
  '[--color-panel:#121623]',
  '[--color-panel-2:#1f2430]',
  '[--color-edge:#1f2937]',
  '[--color-edge-strong:#1f2937]',
  '[--color-ink:#f1f5f9]',
  '[--color-ink-muted:#94a3b8]',
  '[--color-accent-soft:#1f2a52]',
  '[--color-accent-dark:#a5b8ff]',
  '[--color-ok:#86efac]',
  '[--color-ok-soft:#1b2f2a]',
].join(' ');

type Props = {
  deckId: string;
  slide: number;
};

// The viewer's feedback panel in the player (SW-2070 D2): beside the stage, never over it. A thin wrapper over
// src/feedback/*'s shared components — this never reimplements their posting, approval or reopen logic, it only
// reads useFeedback(deckId) and picks the slide currently shown. Shown only while a person with view-only access has
// canComment, and never for someone who can edit: approve/reject are canEdit-gated and a viewer can't edit, so
// canEdit is always false here (mirrored by the deck page's own author panel, which passes deck.canEdit instead).
//
// `hidden lg:grid`: a fixed-width side panel has nowhere to go below a phone or small-tablet width without crushing
// the 16:9 stage, and no part of this brief asks for a stacked or sheet layout there, so it simply doesn't show
// under 1024 px. Hiding it by display, not by unmounting, keeps this the same thin, stateless wrapper at every width.
export function FeedbackPanel({ deckId, slide }: Props) {
  const feedback = useFeedback(deckId);
  const threads = feedback.slides?.find((s) => s.slide === slide)?.threads ?? [];

  return (
    <section
      data-testid="player-feedback-panel"
      aria-label="Feedback"
      className={`hidden w-80 shrink-0 content-start gap-2.5 overflow-y-auto border-l border-[#1f2937] bg-[#0b0f1a] p-3.5 lg:grid print:hidden ${DARK_TOKENS}`}
    >
      <h2 className="text-[11px] font-semibold tracking-[0.12em] text-[#94a3b8] uppercase">
        Feedback
      </h2>
      {feedback.error !== null && (
        <p
          data-testid="player-feedback-panel-error"
          role="alert"
          className="rounded-md bg-[#c0362c]/25 px-3 py-2 text-[12.5px] text-[#fca5a5]"
        >
          {feedback.error}
        </p>
      )}
      <FeedbackThreadList
        threads={threads}
        canEdit={false}
        onCreate={(body) => feedback.create(slide, body)}
        onReply={feedback.reply}
        onApprove={feedback.approve}
        onReject={feedback.reject}
        onReopen={feedback.reopen}
      />
    </section>
  );
}
