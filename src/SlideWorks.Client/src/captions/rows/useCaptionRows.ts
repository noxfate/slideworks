import { useCallback, useEffect, useState } from 'react';
import {
  EMPTY_ROWS,
  layRows,
  nextRowsChangeAt,
  rowsShown,
  tickRows,
  type Measure,
  type Row,
  type RowInput,
  type RowsState,
} from './rowLayout';

export type CaptionRowsView = {
  rows: readonly Row[];
  shown: boolean; // rowsShown(state)
  windowRef: (element: HTMLElement | null) => void; // the rows' window: its content width and font
};

const NO_ROWS: readonly Row[] = [];

// The measure for a box's font: one canvas context for the hook's life. The font is set from the element's computed
// style (the font shorthand can be empty, so its four parts are joined).
function measureFor(context: CanvasRenderingContext2D, element: HTMLElement): Measure {
  const style = getComputedStyle(element);
  context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return (text) => context.measureText(text).width;
}

// Runs the row engine (C1) against the clock, the window's width and font, and the fonts being ready. Until the fonts
// are ready and the window has a width, no rows are laid out. `live` false resets to nothing.
export function useCaptionRows(input: RowInput, live: boolean): CaptionRowsView {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const [fontsReady, setFontsReady] = useState(false);
  const [context] = useState(() => document.createElement('canvas').getContext('2d'));
  const [state, setState] = useState<RowsState>(EMPTY_ROWS);
  // Counts timer firings that changed nothing, so the timer is armed again.
  const [ticks, setTicks] = useState(0);
  // Going not live starts the rows again from nothing.
  const [wasLive, setWasLive] = useState(live);
  if (wasLive !== live) {
    setWasLive(live);
    if (!live) setState(EMPTY_ROWS);
  }
  const windowRef = useCallback((next: HTMLElement | null) => setElement(next), []);

  useEffect(() => {
    let active = true;
    void document.fonts.ready.then(() => {
      if (active) setFontsReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const last = entries.at(-1);
      if (last) setWidth(last.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  const ready = live && fontsReady && width > 0 && element !== null && context !== null;
  const { lines, partial } = input;

  useEffect(() => {
    if (!ready) return;
    const measure = measureFor(context, element);
    let active = true;
    // Placed after the effect has finished: a state set inside it would cascade renders.
    queueMicrotask(() => {
      if (active)
        setState((current) =>
          layRows(current, { lines, partial }, performance.now(), measure, width),
        );
    });
    return () => {
      active = false;
    };
  }, [live, ready, context, element, lines, partial, width]);

  useEffect(() => {
    const at = nextRowsChangeAt(state);
    if (at === null) return;
    const timer = setTimeout(
      () => {
        setState((current) => tickRows(current, performance.now()));
        setTicks((count) => count + 1);
      },
      Math.max(0, at - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [state, ticks]);

  return {
    rows: ready ? state.rows : NO_ROWS,
    shown: ready && rowsShown(state),
    windowRef,
  };
}
