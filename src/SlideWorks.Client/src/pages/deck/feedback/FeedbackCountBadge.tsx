// The count of a slide's open (not resolved, not rejected) feedback threads (SW-2070 D12), drawn on its thumbnail
// next to the slide number. Nothing when there are none.
export function FeedbackCountBadge({ slide, count }: { slide: number; count: number }) {
  if (count === 0) return null;
  const label = `${count} open ${count === 1 ? 'comment' : 'comments'}`;
  return (
    <span
      data-testid="feedback-count-badge"
      role="img"
      aria-label={`Slide ${slide}: ${label}`}
      title={label}
      className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-1.5 text-xs font-semibold text-accent-dark"
    >
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="h-3 w-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2 3h12v7.5H6.5L3 14V10.5H2V3Z" />
      </svg>
      {count}
    </span>
  );
}
