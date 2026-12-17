import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import type { CaptionFeed } from '../captionFeed';
import type { CaptionLine } from '../types';
import { CaptionRowsHarness } from '../../test-support/captions/CaptionRowsHarness';
import { ROWS_FRAME, ROWS_IDS } from '../../test-support/captions/rowsIds';

declare global {
  interface Window {
    __holdFonts?: Promise<unknown>;
    __releaseFonts?: () => void;
    __releaseLoad?: () => void;
    __loadCalls?: string[];
    __timers?: { set: { id: number; delay: number }[]; cleared: number[]; fired: number[] };
  }
}

const line = (seq: number, text: string, over: Partial<CaptionLine> = {}): CaptionLine => ({
  type: 'caption',
  seq,
  kind: 'final',
  lang: 'en',
  from: 'en',
  text,
  translated: true,
  slide: 0,
  revision: 0,
  ...over,
});
const partial = (seq: number, text: string): CaptionLine => line(seq, text, { kind: 'partial' });
const feed = (lines: CaptionLine[], live: CaptionLine | null = null): CaptionFeed => ({
  state: null,
  lines,
  partial: live,
});

// Monospace 20 px is about 12 px a character, so a 400 px window is full at 30 characters.
const TWO_ROWS = 'one two three four five six seven eight nine ten eleven';
const LOTS = `${TWO_ROWS} ${TWO_ROWS} ${TWO_ROWS} ${TWO_ROWS}`;

const rows = (page: Page) => page.getByTestId(ROWS_IDS.row);
// The slot of every row in the DOM, in order.
const slots = (page: Page) => rows(page).evaluateAll((all) => all.map((row) => row.dataset.slot));
const frame = (page: Page) => page.getByTestId(ROWS_FRAME);
// The clock starts at 1000 ms: layout and the fade timers all run on it.
async function startClock(page: Page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}
// Two animation frames, so a ResizeObserver delivery has been handled (the clock is not installed where this is used).
const settle = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );

test('CaptionRows_WhenWordsArrive_ShouldFillTheTopRowLeftAligned', async ({ mount, page }) => {
  await mount(<CaptionRowsHarness feed={feed([line(1, 'hello there world')])} />);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toHaveAttribute('data-slot', '0');
  await expect(rows(page)).toHaveText('hello there world');
  const box = (await frame(page).boundingBox())!;
  const text = (await page.getByTestId(ROWS_IDS.line).boundingBox())!;
  expect(text.x).toBeCloseTo(box.x, 0);
  expect((await rows(page).boundingBox())!.y).toBeCloseTo(box.y, 0);
  await expect(frame(page)).toHaveAttribute('data-shown', 'true');
});

test('CaptionRows_WhenAThirdRowIsNeeded_ShouldRollUpWithoutMovingTheWindow', async ({
  mount,
  page,
}) => {
  await startClock(page);
  const component = await mount(<CaptionRowsHarness feed={feed([], partial(1, TWO_ROWS))} />);
  await expect(rows(page)).toHaveCount(2);
  const before = (await frame(page).boundingBox())!;

  // Far more words than two rows hold, so the roll happens whatever width the font gives a character.
  await component.update(<CaptionRowsHarness feed={feed([], partial(1, LOTS))} />);
  await expect.poll(async () => (await slots(page)).includes('-1')).toBe(true);
  const slotsNow = await slots(page);
  expect(slotsNow.filter((slot) => slot !== '-1')).toEqual(['0', '1']);
  expect(await frame(page).boundingBox()).toEqual(before);
  await page.clock.runFor(300);
  await expect(rows(page)).toHaveCount(2);
  expect(await slots(page)).toEqual(['0', '1']);
  expect(await frame(page).boundingBox()).toEqual(before);
});

test('CaptionRows_WhenSilenceRuns_ShouldFadeTopThenBottomThenMarkNotShown', async ({
  mount,
  page,
}) => {
  await startClock(page);
  await mount(<CaptionRowsHarness feed={feed([line(1, TWO_ROWS)])} />);
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).nth(0)).toHaveAttribute('data-phase', 'shown');

  await page.clock.runFor(4000);
  await expect(rows(page).nth(0)).toHaveAttribute('data-phase', 'fading');
  await expect(rows(page).nth(1)).toHaveAttribute('data-phase', 'shown');
  await page.clock.runFor(2000);
  await expect(rows(page).nth(0)).toHaveCount(1);
  await expect(rows(page).nth(0)).toHaveAttribute('data-phase', 'fading');
  await page.clock.runFor(700);
  await expect(rows(page)).toHaveCount(0);
  await expect(frame(page)).toHaveAttribute('data-shown', 'false');
});

test('CaptionRows_WhenPartial_ShouldMarkItsSegmentPartialWithTheClassAndAriaHidden', async ({
  mount,
  page,
}) => {
  await mount(
    <CaptionRowsHarness feed={feed([line(1, 'first done')], partial(2, 'second now'))} />,
  );
  const segment = page.getByTestId(ROWS_IDS.partial);
  await expect(segment).toHaveText('second now');
  await expect(segment).toHaveAttribute('aria-hidden', 'true');
  await expect(segment).toHaveClass(/heard/);
  await expect(segment).toHaveAttribute('data-seq', '2');
  const done = page.getByTestId(ROWS_IDS.line);
  await expect(done).toHaveText('first done');
  await expect(done).not.toHaveAttribute('aria-hidden', 'true');
  await expect(done).not.toHaveClass(/heard/);
  // Two segments on one row are spaced.
  await expect(rows(page)).toHaveText('first done second now');
});

test('CaptionRows_WhenFinalIsNotTranslated_ShouldShowTheTagAfterItsLastWord', async ({
  mount,
  page,
}) => {
  await mount(<CaptionRowsHarness feed={feed([line(1, TWO_ROWS, { translated: false })])} />);
  await expect(rows(page)).toHaveCount(2);
  const tag = page.getByTestId(ROWS_IDS.notTranslated);
  await expect(tag).toHaveCount(1);
  await expect(tag).toHaveText('not translated');
  // It is on the row of the final's last word.
  await expect(rows(page).nth(1)).toContainText('eleven');
  await expect(rows(page).nth(1).getByTestId(ROWS_IDS.notTranslated)).toHaveCount(1);
  await expect(rows(page).nth(0).getByTestId(ROWS_IDS.notTranslated)).toHaveCount(0);
});

test('CaptionRows_WhenReadingSeqGiven_ShouldTintOnlyThatSeqsSegments', async ({ mount, page }) => {
  // Seq 2 starts on the first row after seq 1 and runs on to the second: two segments of one seq.
  await mount(
    <CaptionRowsHarness feed={feed([line(1, 'alpha one'), line(2, TWO_ROWS)])} readingSeq={2} />,
  );
  await expect(rows(page)).toHaveCount(2);
  const segments = await page.getByTestId(ROWS_IDS.line).evaluateAll((all) =>
    all.map((segment) => ({
      seq: segment.getAttribute('data-seq'),
      reading: segment.getAttribute('data-reading'),
      tinted: segment.className.includes('text-violet-300'),
    })),
  );
  const read = segments.filter((segment) => segment.seq === '2');
  const others = segments.filter((segment) => segment.seq !== '2');
  expect(read.length).toBeGreaterThanOrEqual(2);
  expect(others.length).toBeGreaterThanOrEqual(1);
  for (const segment of read) expect(segment).toMatchObject({ reading: 'true', tinted: true });
  for (const segment of others) expect(segment).toMatchObject({ reading: null, tinted: false });
});

test('CaptionRows_WhenWindowNarrows_ShouldBreakNewRowsAtTheNewWidth', async ({ mount, page }) => {
  const first = 'one two three four five six';
  const component = await mount(<CaptionRowsHarness feed={feed([], partial(1, first))} />);
  await expect(rows(page)).toHaveCount(1);
  const wide = (await page.getByTestId(ROWS_IDS.partial).boundingBox())!;
  expect(wide.width).toBeGreaterThan(160);
  await component.update(<CaptionRowsHarness feed={feed([], partial(1, first))} width={160} />);
  await expect(frame(page)).toHaveCSS('width', '160px');
  await settle(page);
  await component.update(
    <CaptionRowsHarness
      feed={feed([], partial(1, `${first} seven eight nine ten eleven twelve thirteen fourteen`))}
      width={160}
    />,
  );
  await expect.poll(() => rows(page).count()).toBeGreaterThanOrEqual(3);
  // The first row keeps its words; the rows started after the change break within 160 px.
  await expect(rows(page).nth(0)).toHaveText(first);
  const widths = await page
    .getByTestId(ROWS_IDS.partial)
    .evaluateAll((all) => all.map((segment) => segment.getBoundingClientRect().width));
  expect(widths.length).toBeGreaterThanOrEqual(3);
  for (const width of widths.slice(1)) expect(width).toBeLessThanOrEqual(160);
});

test('CaptionRows_WhenLiveTurnsOff_ShouldClearTheRows', async ({ mount, page }) => {
  const lines = feed([line(1, 'hello there')]);
  const component = await mount(<CaptionRowsHarness feed={lines} />);
  await expect(rows(page)).toHaveCount(1);
  await component.update(<CaptionRowsHarness feed={lines} live={false} />);
  await expect(rows(page)).toHaveCount(0);
  await expect(frame(page)).toHaveAttribute('data-shown', 'false');
  // Turning it back on lays the feed's finals at once.
  await component.update(<CaptionRowsHarness feed={lines} />);
  await expect(rows(page)).toHaveText('hello there');
});

test('CaptionRows_WhenReducedMotion_ShouldHaveNoTransitions', async ({ mount, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mount(<CaptionRowsHarness feed={feed([line(1, 'hello there')])} />);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toHaveCSS('transition-duration', '0s');
  await expect(page.getByTestId(ROWS_IDS.line)).toHaveCSS('transition-duration', '0s');
});

// Record every timer: its id and delay, the ids cleared and the ids whose callback ran.
async function recordTimers(page: Page) {
  await page.evaluate(() => {
    const record = {
      set: [] as { id: number; delay: number }[],
      cleared: [] as number[],
      fired: [] as number[],
    };
    window.__timers = record;
    const set = window.setTimeout.bind(window);
    const clear = window.clearTimeout.bind(window);
    window.setTimeout = ((handler: () => void, delay?: number) => {
      const id: number = set(() => {
        record.fired.push(id);
        handler();
      }, delay);
      record.set.push({ id, delay: delay ?? 0 });
      return id;
    }) as typeof window.setTimeout;
    window.clearTimeout = ((id?: number) => {
      if (id !== undefined) record.cleared.push(id);
      clear(id);
    }) as typeof window.clearTimeout;
  });
}

// The timers set and neither cleared nor fired yet, with their delays.
const pendingTimers = (page: Page) =>
  page.evaluate(() => {
    const record = window.__timers!;
    return record.set.filter(
      (timer) => !record.cleared.includes(timer.id) && !record.fired.includes(timer.id),
    );
  });

test('CaptionRows_WhenFeedChangesDuringARoll_ShouldKeepOneTimer', async ({ mount, page }) => {
  await startClock(page);
  await recordTimers(page);
  const component = await mount(<CaptionRowsHarness feed={feed([], partial(1, TWO_ROWS))} />);
  await expect(rows(page)).toHaveCount(2);
  // Exactly one row timer is pending, and a feed change clears it before arming the next.
  const oneTimer = async () => expect.poll(async () => (await pendingTimers(page)).length).toBe(1);
  await oneTimer();
  await page.clock.runFor(1000);
  await oneTimer();
  // Far more words than two rows hold: a roll at 2000, so a row is leaving.
  await component.update(<CaptionRowsHarness feed={feed([], partial(1, LOTS))} />);
  await expect.poll(async () => (await slots(page)).includes('-1')).toBe(true);
  await expect(page.locator('[data-phase="leaving"]')).not.toHaveCount(0);
  await oneTimer();
  const beforeChange = await page.evaluate(() => window.__timers!.set.map((timer) => timer.id));
  // A word 100 ms later, inside the roll: the fades count from this one (2100).
  await page.clock.runFor(100);
  await component.update(<CaptionRowsHarness feed={feed([], partial(1, `${LOTS} zzz`))} />);
  await expect(page.getByTestId(ROWS_IDS.partial).last()).toContainText('zzz');
  await oneTimer();
  // The feed change cleared the timer that was pending before it.
  const stale = await page.evaluate(
    (ids) =>
      ids.filter(
        (id) => !window.__timers!.cleared.includes(id) && !window.__timers!.fired.includes(id),
      ),
    beforeChange,
  );
  expect(stale.length).toBeLessThanOrEqual(0);
  await page.clock.runFor(300);
  await oneTimer();
  // Every leaving row is gone, once, and the two rows are left.
  await expect(rows(page)).toHaveCount(2);
  expect(await slots(page)).toEqual(['0', '1']);
  await page.clock.runFor(3600);
  await expect(rows(page).nth(0)).toHaveAttribute('data-phase', 'shown');
  await page.clock.runFor(100);
  await expect(rows(page).nth(0)).toHaveAttribute('data-phase', 'fading');
  // The top row is gone at 6800; the bottom row shows until 8100.
  await page.clock.runFor(1900);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toHaveAttribute('data-phase', 'shown');
  await page.clock.runFor(100);
  await expect(rows(page)).toHaveAttribute('data-phase', 'fading');
  await page.clock.runFor(700);
  await expect(rows(page)).toHaveCount(0);
});

test('CaptionRows_WhenUnmountedWithATimerSet_ShouldNotUpdate', async ({ mount, page }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  await startClock(page);
  await recordTimers(page);
  const component = await mount(<CaptionRowsHarness feed={feed([line(1, 'hello there')])} />);
  await expect(rows(page)).toHaveCount(1);
  // The row timer is the one set for the first fade, 4000 ms after the word.
  const pending = await page.evaluate(
    () =>
      window.__timers?.set.filter((timer) => timer.delay === 4000).map((timer) => timer.id) ?? [],
  );
  expect(pending.length).toBeGreaterThanOrEqual(1);
  await component.unmount();
  await page.clock.runFor(10000);
  await settle2(page);
  const record = await page.evaluate(() => window.__timers);
  for (const id of pending) {
    expect(record?.cleared).toContain(id);
    expect(record?.fired).not.toContain(id);
  }
  expect(problems).toEqual([]);
});

// The clock is paused in that test, so a frame is waited for with a promise on a message channel instead.
const settle2 = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => done();
        channel.port2.postMessage(0);
      }),
  );

test('CaptionRows_WhenFontsAreNotReady_ShouldLayNothingOut', async ({ mount, page }) => {
  // The page is already loaded when the test starts, so the script runs there, before the component mounts.
  await page.evaluate(() => {
    window.__holdFonts = new Promise((release) => {
      window.__releaseFonts = () => release(document.fonts);
    });
    Object.defineProperty(document.fonts, 'ready', {
      configurable: true,
      get: () => window.__holdFonts,
    });
  });
  await mount(<CaptionRowsHarness feed={feed([line(1, 'hello there')])} />);
  await settle(page);
  await expect(frame(page)).toHaveAttribute('data-shown', 'false');
  await expect(rows(page)).toHaveCount(0);
  await page.evaluate(() => window.__releaseFonts?.());
  await expect(rows(page)).toHaveText('hello there');
});

test('CaptionRows_WhenTheFontFaceIsLoading_ShouldLayNothingOutUntilItLoads', async ({
  mount,
  page,
}) => {
  await page.evaluate(() => {
    window.__loadCalls = [];
    const held = new Promise<FontFace[]>((release) => {
      window.__releaseLoad = () => release([]);
    });
    document.fonts.load = (font: string) => {
      window.__loadCalls?.push(font);
      return held;
    };
  });
  await mount(<CaptionRowsHarness feed={feed([line(1, 'hello there')])} />);
  await settle(page);
  await expect(frame(page)).toHaveAttribute('data-shown', 'false');
  await expect(rows(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.__loadCalls)).toEqual([
    expect.stringContaining('600 20px'),
  ]);
  await page.evaluate(() => window.__releaseLoad?.());
  await expect(rows(page)).toHaveText('hello there');
});

test('CaptionRows_WhenTheFontChanges_ShouldKeepTheRowsAndMeasureNewRowsWithTheNewFont', async ({
  mount,
  page,
}) => {
  await page.evaluate(() => {
    const original = document.fonts.load.bind(document.fonts);
    let calls = 0;
    const held = new Promise<FontFace[]>((release) => {
      window.__releaseLoad = () => release([]);
    });
    document.fonts.load = (font: string) => (calls++ === 0 ? original(font) : held);
  });
  const hello = line(1, 'hello there');
  const component = await mount(<CaptionRowsHarness feed={feed([hello])} />);
  await expect(rows(page)).toHaveText('hello there');
  await component.update(<CaptionRowsHarness feed={feed([hello])} large />);
  await settle(page);
  await expect(rows(page)).toHaveText('hello there');
  await expect(frame(page)).toHaveAttribute('data-shown', 'true');
  await page.evaluate(() => window.__releaseLoad?.());
  const more = line(2, 'aaaa bbbb cccc dddd eeee ffff gggg');
  await component.update(<CaptionRowsHarness feed={feed([hello, more])} large />);
  await expect(rows(page).nth(1)).toBeVisible();
  // 30 px monospace is 18 px a character: rows broken with the old 12 px measure would overflow the window.
  const fits = await rows(page).evaluateAll((all) => {
    const window = all[0].parentElement as HTMLElement;
    return all.map((row) => row.scrollWidth <= window.clientWidth);
  });
  expect(fits.every(Boolean)).toBe(true);
});

test('CaptionRows_WhenTheFontLoadFails_ShouldMeasureWithWhatTheBrowserHas', async ({
  mount,
  page,
}) => {
  await page.evaluate(() => {
    document.fonts.load = () => Promise.reject(new Error('no face'));
  });
  await mount(<CaptionRowsHarness feed={feed([line(1, 'hello there')])} />);
  await expect(rows(page)).toHaveText('hello there');
});

test('CaptionRows_WhenRowsAreLaidOut_ShouldFitTheWindowAsRendered', async ({ mount, page }) => {
  await mount(<CaptionRowsHarness feed={feed([line(1, LOTS)])} />);
  await expect(rows(page).first()).toBeVisible();
  // Reading the DOM in a test is fine: the breaks were decided from canvas measures, and the DOM agrees.
  const fits = await rows(page).evaluateAll((all) => {
    const window = all[0].parentElement as HTMLElement;
    return all.map((row) => row.scrollWidth <= window.clientWidth);
  });
  expect(fits.length).toBeGreaterThan(0);
  expect(fits.every(Boolean)).toBe(true);
});

test('CaptionRows_WhenThai_ShouldBreakBetweenWords', async ({ mount, page }) => {
  const thai =
    'สวัสดีครับวันนี้อากาศดีมากเลยนะครับผมอยากจะบอกว่าขอบคุณทุกคนที่มาร่วมงานในวันนี้เราจะคุยกันเรื่องการทำงานร่วมกัน';
  await mount(<CaptionRowsHarness feed={feed([line(1, thai, { lang: 'th', from: 'th' })])} />);
  await expect.poll(() => rows(page).count()).toBeGreaterThan(1);
  const texts = await rows(page).allTextContents();
  expect(texts.join('')).toBe(thai);
  const starts = new Set<number>([thai.length]);
  for (const part of new Intl.Segmenter('th', { granularity: 'word' }).segment(thai))
    starts.add(part.index);
  let at = 0;
  for (const text of texts) {
    expect(starts.has(at)).toBe(true);
    at += text.length;
  }
  expect(starts.has(at)).toBe(true);
  await expect(page.getByTestId(ROWS_IDS.line).first()).toHaveAttribute('lang', 'th');
});

test('screenshot: CaptionRows_WhenRolledUpWithAPartial_ShouldMatchScreenshot', async ({
  mount,
  page,
}) => {
  await startClock(page);
  await mount(
    <CaptionRowsHarness
      feed={feed(
        [line(1, TWO_ROWS)],
        partial(2, 'and then it keeps going and going well past the end of the line'),
      )}
      readingSeq={1}
    />,
  );
  await expect.poll(async () => (await slots(page)).includes('-1')).toBe(true);
  await page.clock.runFor(300);
  await expect(rows(page)).toHaveCount(2);
  await expect(frame(page)).toHaveScreenshot('caption-rows-rolled-up.png');
});
