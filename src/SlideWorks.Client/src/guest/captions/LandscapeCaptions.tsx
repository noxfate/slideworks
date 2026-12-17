import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { CaptionFeed } from '../../captions/captionFeed';
import { CaptionRows } from '../../captions/rows/CaptionRows';
import { useCaptionRows } from '../../captions/rows/useCaptionRows';
import { ROW_TIMINGS } from '../../captions/rows/rowLayout';
import { CAPTIONS_TEST_IDS as IDS } from '../../captions/testIds';
import { useCaptionChoices, type CaptionChoices } from '../listen/useCaptionChoices';
import { useListen } from '../listen/useListen';
import { CaptionStatus } from './CaptionStatus';

// Font size and row height for each caption size (C5): two rows of this height make the box.
const SIZES: Record<CaptionChoices['captionSize'], { fontPx: number; rowPx: number }> = {
  s: { fontPx: 14, rowPx: 20 },
  m: { fontPx: 17, rowPx: 24 },
  l: { fontPx: 22, rowPx: 30 },
};

// The height of the band below the slide (Below mode). GuestFollowing shrinks the slide by the same amount.
export const BELOW_BAND_CLASS = 'h-16';

const ROWS_IDS = {
  row: IDS.guestRow,
  line: IDS.guestLine,
  partial: IDS.guestPartial,
};

// Caption rows for a phone turned sideways (C5): a fixed, left-aligned box over the bottom left of the full-screen slide,
// film style (Over), or in a fixed-height band below it (Below), as the guest chose in the Captions menu. Absolutely
// placed, so words arriving move nothing. They sit above the tap layer (fixed inset-0 z-10) and let every tap through.
// While listening, the words of the line being read are tinted. Nothing while the guest hid the captions or the speaker
// has them off; paused and reconnecting show their status on the top row.
export function LandscapeCaptions({ feed }: { feed: CaptionFeed }): ReactNode {
  const { state } = feed;
  const { captionSize, captionPlace, captionsShown } = useCaptionChoices();
  const { status, readingSeq, setLandscapeCaptions } = useListen();
  const present = state !== null && state.state !== 'off';
  const visible = captionsShown && present;
  const running = captionsShown && state?.state === 'live';
  const view = useCaptionRows(feed, running);
  // The controller holds the Wake Lock while landscape captions are on screen (C6) and lets go when they leave: it is told
  // each change once, and told false when this unmounts (the phone turned upright).
  const told = useRef(false);
  const tell = useRef(setLandscapeCaptions);
  useEffect(() => {
    tell.current = setLandscapeCaptions;
    if (told.current === visible) return;
    told.current = visible;
    setLandscapeCaptions(visible);
  }, [visible, setLandscapeCaptions]);
  useEffect(
    () => () => {
      if (told.current) tell.current(false);
    },
    [],
  );
  if (!visible || !state) return null;

  const { fontPx, rowPx } = SIZES[captionSize];
  const below = captionPlace === 'below';
  const sizeStyle = {
    '--caption-row': `${rowPx}px`,
    fontSize: fontPx,
    fontWeight: 600,
    lineHeight: `${rowPx}px`,
  } as CSSProperties;
  // The box fades in place from the rows' own state (D6): the fade time is the engine's.
  const fadeStyle: CSSProperties = {
    opacity: running && !view.shown ? 0 : 1,
    transition: `opacity ${ROW_TIMINGS.fadeMs}ms`,
  };
  const content = running ? (
    <CaptionRows
      view={view}
      ids={ROWS_IDS}
      readingSeq={status === 'listening' ? readingSeq : null}
    />
  ) : (
    <div style={{ height: rowPx * 2 }}>
      <CaptionStatus state={state} />
    </div>
  );
  return (
    <div
      data-testid={IDS.guestStrip}
      data-place={captionPlace}
      style={below ? sizeStyle : { ...sizeStyle, ...fadeStyle }}
      className={`pointer-events-none fixed z-[15] text-left text-(--sw-night-ink) ${
        below
          ? `inset-x-0 bottom-0 ${BELOW_BAND_CLASS} overflow-hidden bg-black px-6 pt-[calc((4rem-2*var(--caption-row))/2)]`
          : 'bottom-[14px] left-6 w-[min(600px,71vw)] rounded-[10px] bg-black/70 px-[14px] py-[7px]'
      }`}
    >
      <div style={below ? fadeStyle : undefined}>{content}</div>
    </div>
  );
}
