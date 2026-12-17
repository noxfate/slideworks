import type { CSSProperties, ReactNode } from 'react';
import type { CaptionFeed } from '../../captions/captionFeed';
import { CaptionRows } from '../../captions/rows/CaptionRows';
import { useCaptionRows } from '../../captions/rows/useCaptionRows';
import { ROWS_FRAME, ROWS_IDS } from './rowsIds';

// Component tests only: the rows in a sized window with a fixed font. The frame wraps the window exactly, so its box is
// the window's, and it mirrors the view's `shown`.
export function CaptionRowsHarness({
  feed,
  live = true,
  width = 400,
  readingSeq = null,
  large = false,
}: {
  feed: CaptionFeed;
  live?: boolean;
  width?: number;
  readingSeq?: number | null;
  large?: boolean; // a class on the window that raises the font size, as a screen's size switch does
}): ReactNode {
  const view = useCaptionRows(feed, live);
  const style = {
    width,
    '--caption-row': '30px',
    font: '600 20px/30px monospace',
    background: '#111',
    color: '#fff',
  } as CSSProperties;
  return (
    <div data-testid={ROWS_FRAME} data-shown={view.shown} style={style}>
      <style>{'.rows-large { font-size: 30px; }'}</style>
      <CaptionRows
        view={view}
        ids={ROWS_IDS}
        readingSeq={readingSeq}
        notTranslatedLabel="not translated"
        className={large ? 'rows-large' : undefined}
      />
    </div>
  );
}
