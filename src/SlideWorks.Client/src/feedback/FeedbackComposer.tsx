import { useState, type FormEvent } from 'react';

export type FeedbackComposerProps = {
  placeholder: string;
  submitLabel: string;
  fieldTestId: string;
  submitTestId: string;
  onSubmit: (body: string) => void;
};

const FIELD_CLASS =
  'min-h-[44px] w-full resize-none rounded-md border border-[#1f2937] bg-white/[0.04] px-2.5 py-2 text-[12.5px] text-[#f1f5f9] placeholder:text-[#64748b] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8ea5ff]';
const SUBMIT_CLASS =
  'justify-self-start rounded-md bg-[#2f5bea] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#3b67f0] disabled:cursor-default disabled:bg-white/[0.07] disabled:text-[#64748b] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#8ea5ff]';

// A text field and its submit button, reused for a slide's new-thread composer ("Leave feedback on this slide…")
// and a thread's reply composer ("Reply…") — the only two places feedback text is typed (SW-2070). Submit is
// disabled while the trimmed text is empty; posting calls onSubmit with the trimmed body and clears the field.
export function FeedbackComposer({
  placeholder,
  submitLabel,
  fieldTestId,
  submitTestId,
  onSubmit,
}: FeedbackComposerProps) {
  const [body, setBody] = useState('');
  const trimmed = body.trim();
  const canSubmit = trimmed !== '';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    onSubmit(trimmed);
    setBody('');
  };

  return (
    <form onSubmit={submit} className="grid gap-1.5">
      <textarea
        data-testid={fieldTestId}
        aria-label={placeholder}
        placeholder={placeholder}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={2}
        className={FIELD_CLASS}
      />
      <button
        type="submit"
        data-testid={submitTestId}
        disabled={!canSubmit}
        className={SUBMIT_CLASS}
      >
        {submitLabel}
      </button>
    </form>
  );
}
