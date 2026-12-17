import { describe, expect, it } from 'vitest';
import type { CaptionLine } from '../types';
import {
  EMPTY_ROWS,
  ROW_TIMINGS,
  layRows,
  nextRowsChangeAt,
  rowsShown,
  tickRows,
  type Measure,
  type Row,
  type RowInput,
  type RowsState,
} from './rowLayout';

// 10 px a character, a space included, so a box of 200 px holds 20 characters and closes a row at 18.
const measure: Measure = (text) => text.length * 10;
const WIDTH = 200;

const line = (
  seq: number,
  text: string,
  kind: 'partial' | 'final' = 'final',
  more: Partial<CaptionLine> = {},
): CaptionLine => ({
  type: 'caption',
  seq,
  kind,
  lang: 'en',
  from: 'en',
  text,
  translated: true,
  slide: 0,
  revision: 0,
  ...more,
});
const feed = (lines: CaptionLine[], partial: CaptionLine | null = null): RowInput => ({
  lines,
  partial,
});
const lay = (state: RowsState, input: RowInput, now: number, width = WIDTH) =>
  layRows(state, input, now, measure, width);
const partialOf = (seq: number, text: string, now: number, state: RowsState = EMPTY_ROWS) =>
  lay(state, feed([], line(seq, text, 'partial')), now);
const texts = (state: RowsState, phase = 'shown') =>
  state.rows
    .filter((row) => row.phase === phase)
    .map((row) => row.words.map((w, i) => (i && w.space ? ' ' : '') + w.text).join(''));
const slots = (state: RowsState) =>
  state.rows.filter((row) => row.phase === 'shown').map((row) => row.slot);
const W18 = 'aaaaaaaaaaaaaaaaaa'; // 18 characters: one word fills a row to 90%

describe('layRows', () => {
  it('layRows_WhenWordsFitOneRow_ShouldKeepThemOnTheTopRow', () => {
    const state = partialOf(1, 'hello there world', 0);
    expect(texts(state)).toEqual(['hello there world']);
    expect(slots(state)).toEqual([0]);
  });

  it('layRows_WhenRowReachesNinetyPercent_ShouldStartTheNextWordOnANewRow', () => {
    // "aaaaaaaaa bbbbbbbb" is 18 characters = 180 px = 90% of 200; "c" would still fit.
    const state = partialOf(1, 'aaaaaaaaa bbbbbbbb c', 0);
    expect(texts(state)).toEqual(['aaaaaaaaa bbbbbbbb', 'c']);
    expect(slots(state)).toEqual([0, 1]);
  });

  it('layRows_WhenNextWordWouldNotFit_ShouldStartANewRow', () => {
    // "aaaaaa bbbbbb" is 130 px (under 90%); adding " cccccccc" makes 220 px.
    const state = partialOf(1, 'aaaaaa bbbbbb cccccccc', 0);
    expect(texts(state)).toEqual(['aaaaaa bbbbbb', 'cccccccc']);
  });

  it('layRows_WhenAThirdRowIsNeeded_ShouldRollBothRowsUpAndMarkTheTopLeaving', () => {
    const state = partialOf(1, `${W18} ${W18} ${W18}`, 100);
    expect(texts(state)).toEqual([W18, W18]);
    expect(slots(state)).toEqual([0, 1]);
    const leaving = state.rows.find((row) => row.phase === 'leaving') as Row;
    expect(leaving.slot).toBe(-1);
    expect(leaving.since).toBe(100);
    expect(leaving.words[0].key).toBe('1:0');
    expect(state.rows.map((row) => row.id)).toEqual([0, 1, 2]);
  });

  it('layRows_WhenAWordIsWiderThanTheBox_ShouldPutItAloneOnItsRow', () => {
    const wide = 'w'.repeat(25);
    const state = partialOf(1, `hi ${wide} yo`, 0);
    // "hi" then the wide word does not fit with it; the wide row is full, so "yo" starts the next row and "hi" leaves.
    expect(state.rows.find((row) => row.words[0].text === wide)?.words).toHaveLength(1);
    expect(texts(state)).toEqual([wide, 'yo']);
  });

  it('layRows_WhenPartialGrows_ShouldAppendOnlyTheNewWords', () => {
    const first = partialOf(1, 'one two', 0);
    const second = partialOf(1, 'one two three', 50, first);
    expect(texts(second)).toEqual(['one two three']);
    expect(second.rows[0].words[0]).toBe(first.rows[0].words[0]);
    expect(second.rows[0].words[1]).toBe(first.rows[0].words[1]);
    expect(second.rows[0].words.map((w) => w.key)).toEqual(['1:0', '1:1', '1:2']);
    expect(second.lastWordAt).toBe(50);
  });

  it('layRows_WhenFinalArrives_ShouldMarkItsWordsFinalOnEveryRow', () => {
    const partial = partialOf(1, `${W18} bb cc`, 0);
    expect(partial.rows.flatMap((row) => row.words).every((w) => !w.final)).toBe(true);
    const settled = lay(
      partial,
      feed([line(1, `${W18} bb cc`, 'final', { translated: false })]),
      10,
    );
    const words = settled.rows.flatMap((row) => row.words);
    expect(settled.rows).toHaveLength(2);
    expect(words).toHaveLength(3);
    expect(words.every((w) => w.final && !w.translated)).toBe(true);
    expect(settled.lastWordAt).toBe(0);
  });

  it('layRows_WhenALateFinalIsOlderThanThePlacedSeqs_ShouldDropIt', () => {
    const state = lay(EMPTY_ROWS, feed([line(5, 'newer line')]), 0);
    const late = lay(state, feed([line(3, 'late catch up'), line(5, 'newer line')]), 10);
    expect(late).toBe(state);
    expect(texts(late)).toEqual(['newer line']);
  });

  it('layRows_WhenSpeechFollowsASilence_ShouldStartANewRow', () => {
    const first = partialOf(1, 'hello', 0);
    const same = partialOf(1, 'hello world', 3999, first);
    expect(texts(same)).toEqual(['hello world']);
    const state = partialOf(1, 'hello world', 0);
    const later = partialOf(1, 'hello world again', 4500, state);
    expect(texts(later)).toEqual(['again']);
  });

  it('layRows_WhenOnlyTheBottomRowIsLeft_ShouldMoveItUpAndWriteBelow', () => {
    const state = partialOf(1, `${W18} bottom`, 0);
    expect(slots(state)).toEqual([0, 1]);
    // At 4500 the top row has faded (4000); the bottom one is still shown.
    const next = partialOf(1, `${W18} bottom more`, 4500, state);
    const shown = next.rows.filter((row) => row.phase === 'shown');
    expect(shown.map((row) => [row.slot, row.words.map((w) => w.text).join(' ')])).toEqual([
      [0, 'bottom'],
      [1, 'more'],
    ]);
    expect(next.rows.find((row) => row.phase === 'fading')?.since).toBe(4000);
  });

  it('layRows_WhenEverythingFaded_ShouldPutTheNextLineOnTheTopRow', () => {
    const state = partialOf(1, `${W18} bottom`, 0);
    const next = partialOf(1, `${W18} bottom more`, 7000, state);
    expect(next.rows.map((row) => row.phase)).toEqual(['shown']);
    expect(slots(next)).toEqual([0]);
    expect(texts(next)).toEqual(['more']);
  });

  it('layRows_WhenAFinalRepeatsASeqWithOtherText_ShouldStartAgainFromEmpty', () => {
    const state = lay(EMPTY_ROWS, feed([line(1, 'hello world'), line(2, 'second one')]), 0);
    const restarted = lay(state, feed([line(1, 'bonjour le monde', 'final', { lang: 'fr' })]), 100);
    expect(texts(restarted)).toEqual(['bonjour le monde']);
    expect(restarted.rows).toHaveLength(1);
    expect(restarted.rows[0].id).toBe(0);
    expect(restarted.rows[0].words.every((w) => w.lang === 'fr')).toBe(true);
  });

  it('layRows_WhenAFinalRepeatsASeqWithOnlyOtherTextOrOnlyOtherLang_ShouldStartAgainFromEmpty', () => {
    const state = lay(EMPTY_ROWS, feed([line(1, 'hello world'), line(2, 'second one')]), 0);
    const text = lay(state, feed([line(1, 'hello there')]), 100);
    expect(texts(text)).toEqual(['hello there']);
    expect(text.rows[0].id).toBe(0);
    const lang = lay(state, feed([line(1, 'hello world', 'final', { lang: 'fr' })]), 100);
    expect(texts(lang)).toEqual(['hello world']);
    expect(lang.rows[0].id).toBe(0);
    expect(lang.rows[0].words[0].lang).toBe('fr');
    // the same final again is not a new source
    expect(lay(state, feed([line(1, 'hello world'), line(2, 'second one')]), 100)).toBe(state);
  });

  it('layRows_WhenAFinalDiffersFromItsPartial_ShouldSettleTheWordsNotStartAgain', () => {
    const partial = partialOf(1, 'helo wrld', 0);
    const settled = lay(partial, feed([line(1, 'hello there world')]), 10);
    expect(settled.rows).toHaveLength(1);
    expect(settled.rows[0].id).toBe(partial.rows[0].id);
    const words = settled.rows[0].words;
    expect(words.map((w) => w.key)).toEqual(['1:0', '1:1', '1:2']);
    expect(words.every((w) => w.final)).toBe(true);
    // placed words keep their first text until revisions land
    expect(words[0].text).toBe('helo');
  });

  it('layRows_WhenWidthChanges_ShouldKeepShownRowsAndBreakNewRowsAtTheNewWidth', () => {
    const state = partialOf(1, 'aaaaaa bbbbbb', 0);
    const narrow = lay(state, feed([], line(1, 'aaaaaa bbbbbb cc dd', 'partial')), 10, 100);
    expect(narrow.width).toBe(100);
    // The shown row keeps its 130 px of words; being wider than the new box, it closes: the new words start a row.
    expect(texts(narrow)).toEqual(['aaaaaa bbbbbb', 'cc dd']);
    const wide = lay(narrow, feed([], line(1, 'aaaaaa bbbbbb cc dd ee', 'partial')), 20, 400);
    expect(texts(wide)).toEqual(['aaaaaa bbbbbb', 'cc dd ee']);
  });

  it('layRows_WhenNothingChanged_ShouldReturnTheSameState', () => {
    const state = lay(
      EMPTY_ROWS,
      feed([line(1, 'hello there')], line(2, 'and more', 'partial')),
      0,
    );
    expect(lay(state, feed([line(1, 'hello there')], line(2, 'and more', 'partial')), 1000)).toBe(
      state,
    );
    expect(lay(EMPTY_ROWS, feed([]), 0, 0)).toBe(EMPTY_ROWS);
  });

  it('layRows_WhenSilenceIsExactlyTheFadeTime_ShouldStartANewRow', () => {
    const state = partialOf(1, 'hello', 0);
    expect(texts(partialOf(1, 'hello a', 3999, state))).toEqual(['hello a']);
    const at = partialOf(1, 'hello a', 4000, state);
    expect(texts(at)).toEqual(['a']);
    expect(at.rows.map((row) => row.phase)).toEqual(['fading', 'shown']);
  });

  it('layRows_WhenCalledLongAfterASilence_ShouldRunTheDueFadesFirst', () => {
    const state = partialOf(1, `${W18} bottom`, 0);
    const after = partialOf(1, `${W18} bottom x`, 100000, state);
    expect(after.rows).toHaveLength(1);
    expect(slots(after)).toEqual([0]);
    const half = partialOf(1, `${W18} bottom x`, 4500, state);
    expect(slots(half)).toEqual([0, 1]);
  });

  it('layRows_WhenPartialIsAtOrBelowTheNewestFinal_ShouldIgnoreIt', () => {
    const state = lay(EMPTY_ROWS, feed([line(2, 'final two')]), 0);
    const same = lay(state, feed([line(2, 'final two')], line(2, 'final two more', 'partial')), 5);
    expect(same).toBe(state);
    const older = lay(state, feed([line(2, 'final two')], line(1, 'older partial', 'partial')), 5);
    expect(older).toBe(state);
  });

  it('layRows_WhenTwoSeqsArriveInOneCall_ShouldFlowTheSecondOnTheSameRow', () => {
    const state = lay(EMPTY_ROWS, feed([line(1, 'one two')], line(2, 'three', 'partial')), 0);
    expect(texts(state)).toEqual(['one two three']);
    expect(state.rows[0].words.map((w) => w.seq)).toEqual([1, 1, 2]);
  });
});

describe('tickRows', () => {
  const twoRows = () => partialOf(1, `${W18} bottom`, 1000);

  it('tickRows_WhenSilenceReachesFourSeconds_ShouldFadeTheTopRowThenTheOtherTwoSecondsLater', () => {
    const state = twoRows();
    expect(tickRows(state, 4999)).toBe(state);
    const first = tickRows(state, 5000);
    expect(first.rows.map((r) => [r.slot, r.phase, r.since])).toEqual([
      [0, 'fading', 5000],
      [1, 'shown', null],
    ]);
    expect(tickRows(first, 5699)).toBe(first);
    const second = tickRows(first, 7000);
    expect(second.rows.map((r) => [r.slot, r.phase, r.since])).toEqual([[1, 'fading', 7000]]);
    // one jump runs both fades at their own times (a long fade keeps the first row to look at)
    const jump = tickRows(state, 7100, { ...ROW_TIMINGS, fadeMs: 5000 });
    expect(jump.rows.map((r) => [r.slot, r.phase, r.since])).toEqual([
      [0, 'fading', 5000],
      [1, 'fading', 7000],
    ]);
  });

  it('tickRows_WhenFadeOrRollEnds_ShouldRemoveTheRow', () => {
    const faded = tickRows(twoRows(), 5000);
    expect(tickRows(faded, 5000 + ROW_TIMINGS.fadeMs - 1).rows).toHaveLength(2);
    expect(tickRows(faded, 5000 + ROW_TIMINGS.fadeMs).rows.map((r) => r.slot)).toEqual([1]);
    const rolled = partialOf(1, `${W18} ${W18} ${W18}`, 100);
    expect(rolled.rows.some((r) => r.phase === 'leaving')).toBe(true);
    expect(tickRows(rolled, 100 + ROW_TIMINGS.rollMs - 1)).toBe(rolled);
    expect(tickRows(rolled, 100 + ROW_TIMINGS.rollMs).rows.some((r) => r.phase === 'leaving')).toBe(
      false,
    );
  });
});

describe('nextRowsChangeAt', () => {
  it('nextRowsChangeAt_WhenRowsAreShown_ShouldGiveTheNextFadeOrRemoval', () => {
    const state = partialOf(1, `${W18} bottom`, 1000);
    expect(nextRowsChangeAt(state)).toBe(5000);
    const first = tickRows(state, 5000);
    expect(nextRowsChangeAt(first)).toBe(5700);
    const removed = tickRows(first, 5700);
    expect(nextRowsChangeAt(removed)).toBe(7000);
    const last = tickRows(removed, 7000);
    expect(nextRowsChangeAt(last)).toBe(7700);
    expect(nextRowsChangeAt(tickRows(last, 7700))).toBeNull();
    expect(nextRowsChangeAt(EMPTY_ROWS)).toBeNull();
  });
});

describe('rowsShown', () => {
  it('rowsShown_WhenOnlyFadingRowsAreLeft_ShouldBeFalse', () => {
    const state = partialOf(1, 'hello', 0);
    expect(rowsShown(state)).toBe(true);
    const fading = tickRows(state, 4000);
    expect(fading.rows).toHaveLength(1);
    expect(rowsShown(fading)).toBe(false);
    expect(rowsShown(EMPTY_ROWS)).toBe(false);
  });
});
