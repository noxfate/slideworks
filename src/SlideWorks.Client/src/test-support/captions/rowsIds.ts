import type { CaptionRowsIds } from '../../captions/rows/CaptionRows';

// Literal ids: `ids` is a prop of the view, so the harness picks its own.
export const ROWS_IDS: Required<CaptionRowsIds> = {
  row: 'rows-row',
  line: 'rows-line',
  partial: 'rows-partial',
  notTranslated: 'rows-not-translated',
};
export const ROWS_FRAME = 'rows-frame';
