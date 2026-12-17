import { CAPTIONS_TEST_IDS } from '../../captions/testIds';
import { CaptionRows } from '../../captions/rows/CaptionRows';
import { useCaptionRows } from '../../captions/rows/useCaptionRows';
import { CaptionsDebugBar } from './CaptionsDebugBar';
import styles from './CaptionsLayer.module.css';
import { useScreenCaptions } from './useScreenCaptions';

// The captions over the big screen's canvas (SW-884 D18, D31, changed by SW-1260 and SW-1392): the words as heard, in
// the deck's big screen captions language, on two fixed rows that roll up (the row engine, C1). The box has a fixed size
// and position (bottom left, beside the join bar) and the text is left-aligned in it. While the room is live the box
// stays mounted and fades in place after silence (D6); with the look's captions flag off, the room not live or no
// provider it renders nothing, so the deck page, RenderPage and thumbnails are unchanged.
//
// While an admin has caption debug on, translated lines carry the text they came from, and CaptionsDebugBar shows the two
// side by side instead (D13).
export function CaptionsLayer({ enabled }: { enabled: boolean }) {
  const feed = useScreenCaptions();
  const live = enabled && feed !== null && feed.state?.state === 'live';
  const view = useCaptionRows({ lines: feed?.lines ?? [], partial: feed?.partial ?? null }, live);

  if (!live) return null;
  // Caption debug is on when the lines carry their source: show the side-by-side box instead of the rows.
  if (feed.lines.some((line) => line.source !== undefined) || feed.partial?.source !== undefined)
    return <CaptionsDebugBar lines={feed.lines} partial={feed.partial} />;

  return (
    <div
      className={styles.bar}
      data-testid={CAPTIONS_TEST_IDS.screenBar}
      data-shown={view.shown}
      aria-live="off"
    >
      <CaptionRows
        view={view}
        className={styles.window}
        ids={{
          row: CAPTIONS_TEST_IDS.screenRow,
          line: CAPTIONS_TEST_IDS.screenLine,
          partial: CAPTIONS_TEST_IDS.screenPartial,
        }}
      />
    </div>
  );
}
