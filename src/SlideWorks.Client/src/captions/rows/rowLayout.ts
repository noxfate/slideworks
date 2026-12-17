import type { CaptionLine } from '../types';
import { splitWords } from './splitWords';

// The row engine (C1): lays a caption feed's words on two fixed rows. Pure: every function returns new state, and the
// same object when nothing changed. Times are ms from one monotonic clock; widths are CSS px.

export const ROWS = 2;
export type RowTimings = {
  fullAt: number;
  fadeAfterMs: number;
  fadeGapMs: number;
  fadeMs: number;
  rollMs: number;
};
export const ROW_TIMINGS: RowTimings = {
  fullAt: 0.9,
  fadeAfterMs: 4000,
  fadeGapMs: 2000,
  fadeMs: 700,
  rollMs: 280,
};

// Width in CSS px of `text` in the box's font. The hook passes a canvas measure; Vitest passes a fake.
export type Measure = (text: string) => number;

export type RowWord = {
  key: string; // `${seq}:${index}`, stable while the word is shown
  seq: number;
  index: number; // the word's place in its line's splitWords list
  text: string; // the word with the punctuation after it
  space: boolean; // the text had whitespace before this word (false for Thai)
  final: boolean; // false while it comes from a partial (D7: dimmer)
  lang: string;
  translated: boolean; // the final's flag; true for a partial's words
};
export type RowPhase = 'shown' | 'fading' | 'leaving';
export type Row = {
  id: number; // increases through the run; the React key
  slot: number; // 0 = top row, 1 = bottom row, -1 = rolled off the top
  words: RowWord[];
  phase: RowPhase; // 'fading' = silence fade (D3); 'leaving' = rolled off (slot -1)
  since: number | null; // ms when phase became fading or leaving; null while shown
};

// What the engine knows of a seq it has placed words for.
type Placed = { count: number; final: boolean; revision: number; text: string; lang: string };
// Engine bookkeeping: the hook and the view never read it.
type Engine = {
  placed: ReadonlyMap<number, Placed>;
  newest: number; // the highest seq with placed words
  faded: number; // rows faded since the last word was added
  nextId: number;
};

export type RowsState = {
  rows: readonly Row[]; // shown rows plus fading and leaving rows until their animation ends
  width: number; // px the next new row breaks at
  lastWordAt: number | null;
};

// What every state really is: a RowsState with its bookkeeping. Not exported; the public functions cast at their edge.
type EngineState = RowsState & { engine: Engine };

const EMPTY_ENGINE_ROWS: EngineState = {
  rows: [],
  width: 0,
  lastWordAt: null,
  engine: { placed: new Map(), newest: -Infinity, faded: 0, nextId: 0 },
};
export const EMPTY_ROWS: RowsState = EMPTY_ENGINE_ROWS;

export type RowInput = { lines: readonly CaptionLine[]; partial: CaptionLine | null };

export const rowsShown = (state: RowsState): boolean =>
  state.rows.some((row) => row.phase === 'shown');

const shownRows = (rows: readonly Row[]): Row[] => rows.filter((row) => row.phase === 'shown');

const fadeDue = (state: EngineState, timings: RowTimings): number | null =>
  state.lastWordAt === null || !rowsShown(state)
    ? null
    : state.lastWordAt + timings.fadeAfterMs + state.engine.faded * timings.fadeGapMs;

const endsAt = (row: Row, timings: RowTimings): number | null =>
  row.since === null || row.phase === 'shown'
    ? null
    : row.since + (row.phase === 'fading' ? timings.fadeMs : timings.rollMs);

// Runs the fades and removals due at `now`. A fade starts at its due time, not at `now`.
export function tickRows(
  state: RowsState,
  now: number,
  timings: RowTimings = ROW_TIMINGS,
): RowsState {
  return tick(state as EngineState, now, timings);
}

function tick(state: EngineState, now: number, timings: RowTimings): EngineState {
  let rows = state.rows;
  let faded = state.engine.faded;
  for (;;) {
    const at = fadeDue({ ...state, rows, engine: { ...state.engine, faded } }, timings);
    if (at === null || at > now) break;
    const top = shownRows(rows).reduce((a, b) => (a.slot <= b.slot ? a : b));
    rows = rows.map((row) => (row === top ? { ...row, phase: 'fading', since: at } : row));
    faded += 1;
  }
  const kept = rows.filter((row) => {
    const end = endsAt(row, timings);
    return end === null || end > now;
  });
  if (
    kept.length === state.rows.length &&
    faded === state.engine.faded &&
    kept.every((row, i) => row === state.rows[i])
  )
    return state;
  return { ...state, rows: kept, engine: { ...state.engine, faded } };
}

// The next time tickRows has something to do, or null when there is nothing left to change.
export function nextRowsChangeAt(
  state: RowsState,
  timings: RowTimings = ROW_TIMINGS,
): number | null {
  const times = state.rows.map((row) => endsAt(row, timings));
  times.push(fadeDue(state as EngineState, timings));
  const due = times.filter((time): time is number => time !== null);
  return due.length ? Math.min(...due) : null;
}

const rowText = (row: Row): string =>
  row.words.map((word, i) => (i > 0 && word.space ? ' ' : '') + word.text).join('');

// A mutable copy of the state for one layRows call.
type Work = {
  rows: Row[];
  placed: Map<number, Placed>;
  newest: number;
  faded: number;
  nextId: number;
  lastWordAt: number | null;
  dirty: boolean;
};

function startRow(work: Work, now: number): Row {
  const shown = shownRows(work.rows);
  const hasTop = shown.some((row) => row.slot === 0);
  const hasBottom = shown.some((row) => row.slot === 1);
  let slot = 1;
  if (shown.length === 0)
    slot = 0; // D4: the first line after a full fade, or the first ever, takes the top row
  else if (hasTop && hasBottom) {
    // Both rows are written: everything moves up one row, and the top one leaves.
    work.rows = work.rows.map((row) =>
      row.phase !== 'shown'
        ? row
        : row.slot === 0
          ? { ...row, slot: -1, phase: 'leaving', since: now }
          : { ...row, slot: 0 },
    );
  } else if (hasBottom) {
    // D5: the line left moves up to the top row, and the new line goes under it.
    work.rows = work.rows.map((row) => (row.phase === 'shown' ? { ...row, slot: 0 } : row));
  }
  const row: Row = { id: work.nextId, slot, words: [], phase: 'shown', since: null };
  work.nextId += 1;
  work.rows = [...work.rows, row];
  return row;
}

function addWord(
  work: Work,
  word: RowWord,
  now: number,
  measure: Measure,
  width: number,
  timings: RowTimings,
): void {
  const silent = work.lastWordAt !== null && now - work.lastWordAt >= timings.fadeAfterMs;
  let current = shownRows(work.rows).reduce<Row | null>(
    (a, b) => (a === null || b.slot > a.slot ? b : a),
    null,
  );
  let need = current === null || silent;
  if (!need && current && current.words.length > 0) {
    const text = rowText(current);
    const full = measure(text) >= timings.fullAt * width;
    const over = measure(text + (word.space ? ' ' : '') + word.text) > width;
    need = full || over;
  }
  if (need) current = startRow(work, now);
  const target = current as Row;
  const placed: Row = { ...target, words: [...target.words, word] };
  work.rows = work.rows.map((row) => (row === target ? placed : row));
  work.lastWordAt = now;
  work.faded = 0;
  work.dirty = true;
}

// Marks a seq's placed words final on every row (D15), with the final's translated flag.
function settleWords(work: Work, line: CaptionLine): void {
  work.rows = work.rows.map((row) =>
    row.words.some(
      (word) => word.seq === line.seq && (!word.final || word.translated !== line.translated),
    )
      ? {
          ...row,
          words: row.words.map((word) =>
            word.seq === line.seq ? { ...word, final: true, translated: line.translated } : word,
          ),
        }
      : row,
  );
}

// The row being written: the newest shown row, unless the silence since the last word has passed the fade time.
function writableRow(work: Work, now: number, timings: RowTimings): Row | null {
  const silent = work.lastWordAt !== null && now - work.lastWordAt >= timings.fadeAfterMs;
  if (silent) return null;
  return shownRows(work.rows).reduce<Row | null>(
    (a, b) => (a === null || b.slot > a.slot ? b : a),
    null,
  );
}

// Puts `list` on `target`. From position `at` (the first changed or inserted word; -1 for none) the words that no
// longer fit go to new rows by the new-row rules, which can roll up. The row's first word never moves alone onto an
// empty row: when `at` is 0, the words after it move from the first one that no longer fits. Moving words are not
// speech: the silence clock stays.
function setRow(
  work: Work,
  target: Row,
  list: RowWord[],
  at: number,
  now: number,
  measure: Measure,
  width: number,
  timings: RowTimings,
): void {
  const widthOf = (words: RowWord[]) => measure(rowText({ ...target, words }));
  let keep = list.length;
  if (at >= 0 && widthOf(list) > width) {
    if (at > 0) keep = at;
    else
      for (let end = 2; end <= list.length; end += 1)
        if (widthOf(list.slice(0, end)) > width) {
          keep = end - 1;
          break;
        }
  }
  const stay = list.slice(0, keep);
  if (stay.length === 0) work.rows = work.rows.filter((row) => row !== target);
  else work.rows = work.rows.map((row) => (row === target ? { ...target, words: stay } : row));
  const { lastWordAt, faded } = work;
  for (const word of list.slice(keep)) addWord(work, word, now, measure, width, timings);
  work.lastWordAt = lastWordAt;
  work.faded = faded;
  work.dirty = true;
}

// Revises a seq's placed words to the line's new words (D7): only on the row being written. Returns the new count of
// placed words.
function reviseSeq(
  work: Work,
  line: CaptionLine,
  count: number,
  now: number,
  measure: Measure,
  width: number,
  timings: RowTimings,
): number {
  const target = writableRow(work, now, timings);
  if (!target) return count;
  const words = splitWords(line.text, line.lang);
  const onTarget = new Set(
    target.words.filter((word) => word.seq === line.seq).map((word) => word.index),
  );
  let kept = count;
  // Extra words go only from the row being written, newest first.
  for (let index = count - 1; index >= words.length && onTarget.has(index); index -= 1)
    kept = index;
  let firstChanged = -1;
  const revised = target.words
    .filter((word) => word.seq !== line.seq || word.index < kept)
    .map((word, at) => {
      if (word.seq !== line.seq || word.index >= words.length) return word;
      const next = words[word.index];
      if (next.text === word.text) return word;
      if (firstChanged < 0) firstChanged = at;
      return {
        ...word,
        text: next.text,
        space: word.index === 0 || next.space,
        lang: line.lang,
        translated: line.kind === 'final' ? line.translated : true,
      };
    });
  if (firstChanged < 0 && revised.length === target.words.length) return kept;
  setRow(work, target, revised, firstChanged, now, measure, width, timings);
  return kept;
}

// An older seq grows while a newer seq is already placed: its new words go right after its last placed word when that
// is on the row being written, else they are dropped (rows that rolled up are frozen). Returns the new count.
function insertWords(
  work: Work,
  line: CaptionLine,
  count: number,
  now: number,
  measure: Measure,
  width: number,
  timings: RowTimings,
): number {
  const target = writableRow(work, now, timings);
  const words = splitWords(line.text, line.lang);
  const last = target?.words.findIndex((word) => word.seq === line.seq && word.index === count - 1);
  if (!target || last === undefined || last < 0) return count;
  const added: RowWord[] = words.slice(count).map((word, i) => ({
    key: `${line.seq}:${count + i}`,
    seq: line.seq,
    index: count + i,
    text: word.text,
    space: word.space,
    final: false,
    lang: line.lang,
    translated: true,
  }));
  const list = [...target.words.slice(0, last + 1), ...added, ...target.words.slice(last + 1)];
  setRow(work, target, list, last + 1, now, measure, width, timings);
  work.lastWordAt = now;
  work.faded = 0;
  return words.length;
}

// Takes one line's words: places the new ones and revises the placed ones whose text changed.
function placeSeq(
  work: Work,
  line: CaptionLine,
  now: number,
  measure: Measure,
  width: number,
  timings: RowTimings,
): void {
  const held = work.placed.get(line.seq);
  // A late catch-up never goes into the middle.
  if (!held && line.seq < work.newest) return;
  const isFinal = line.kind === 'final';
  // A final already seen is only replaced by a higher revision.
  if (held?.final && (!isFinal || line.revision <= held.revision)) return;
  const words = splitWords(line.text, line.lang);
  let count = held ? reviseSeq(work, line, held.count, now, measure, width, timings) : 0;
  // Words stay in seq order: an older seq's new words never go after a newer seq's.
  let wanted = words.length;
  if (held && line.seq < work.newest && wanted > count) {
    count = insertWords(work, line, count, now, measure, width, timings);
    wanted = count;
  }
  for (let index = count; index < wanted; index += 1) {
    // The first word of a line is spaced from the words before it on the row (the view ignores it on a row's first word).
    const { text } = words[index];
    const space = index === 0 || words[index].space;
    addWord(
      work,
      {
        key: `${line.seq}:${index}`,
        seq: line.seq,
        index,
        text,
        space,
        final: false,
        lang: line.lang,
        translated: true,
      },
      now,
      measure,
      width,
      timings,
    );
  }
  const total = Math.max(count, wanted);
  if (total === 0) return;
  work.placed.set(line.seq, {
    count: total,
    final: isFinal,
    revision: isFinal ? line.revision : (held?.revision ?? -1),
    text: line.text,
    lang: line.lang,
  });
  work.newest = Math.max(work.newest, line.seq);
  if (isFinal) {
    settleWords(work, line);
    work.dirty = true;
  } else if (wanted > count) work.dirty = true;
}

// A final for a seq whose words are already final, at a revision no higher than the one seen, but with other text or
// language: the feed started again (a language switch). Mirrors mergeCaptionLines.
function isNewSource(state: EngineState, lines: readonly CaptionLine[]): boolean {
  return lines.some((line) => {
    const held = state.engine.placed.get(line.seq);
    return (
      held !== undefined &&
      held.final &&
      line.revision <= held.revision &&
      (line.text !== held.text || line.lang !== held.lang)
    );
  });
}

export function layRows(
  state: RowsState,
  input: RowInput,
  now: number,
  measure: Measure,
  width: number,
  timings: RowTimings = ROW_TIMINGS,
): RowsState {
  let base = tick(state as EngineState, now, timings);
  if (isNewSource(base, input.lines)) base = { ...EMPTY_ENGINE_ROWS, width };
  const work: Work = {
    rows: [...base.rows],
    placed: new Map(base.engine.placed),
    newest: base.engine.newest,
    faded: base.engine.faded,
    nextId: base.engine.nextId,
    lastWordAt: base.lastWordAt,
    dirty: false,
  };
  const newestFinal = input.lines.reduce((top, line) => Math.max(top, line.seq), -Infinity);
  for (const line of input.lines) placeSeq(work, line, now, measure, width, timings);
  // A partial at or below the newest final's seq is its own (or an older) line, already final: ignore it.
  if (input.partial && input.partial.seq > newestFinal)
    placeSeq(work, input.partial, now, measure, width, timings);
  if (!work.dirty) return base.width === width ? base : { ...base, width };
  const next: EngineState = {
    rows: work.rows,
    width,
    lastWordAt: work.lastWordAt,
    engine: { placed: work.placed, newest: work.newest, faded: work.faded, nextId: work.nextId },
  };
  return next;
}
