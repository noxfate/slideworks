import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import { CAPTIONS_TEST_IDS as IDS } from '../../captions/testIds';
import type { CaptionsState } from '../../captions/types';
import { captionLine, captionsState } from '../../test-support/fixtures/captions';
import { guestView } from '../../test-support/fixtures/guestStates';
import { GuestFollowingHarness } from '../../test-support/listen/GuestFollowingHarness';
import { GuestLanguageContext } from '../language/GuestLanguageContext';
import {
  LANGS,
  LANG_TITLE,
  expectEveryControlFits,
  expectNoTemplateText,
  type Lang,
} from '../i18nFit';
import { expectNoTemplateWords } from '../i18nFitBoxes';

const PORTRAIT = { width: 390, height: 844 };
const LANDSCAPE = { width: 844, height: 390 };
const SPEAKER = 'Sam Rivera';

// Caption text is content in the reader's language, so each language reads its own line (the translation of one sentence).
const SHORT: Record<Lang, string> = {
  en: 'Slice by user action, not by layer.',
  de: 'Nach Nutzeraktion schneiden, nicht nach Schicht.',
  th: 'ขั้นแรกที่ต้องแบ่งคือการกระทำของผู้ใช้ ไม่ใช่เลเยอร์',
  ja: 'レイヤーではなく、ユーザーの操作で分割します。',
};
const LONG: Record<Lang, string> = {
  en: 'Smaller changes are reviewed the same day, and when something breaks there is far less to roll back, so people see the work sooner and tell us what they think.',
  de: 'Kleinere Änderungen werden noch am selben Tag geprüft, und wenn etwas kaputtgeht, muss viel weniger zurückgenommen werden, sodass alle die Arbeit früher sehen und uns sagen, was sie davon halten.',
  th: 'การเปลี่ยนแปลงที่เล็กลงได้รับการรีวิวภายในวันเดียวกัน และเมื่อมีอะไรพัง ก็มีสิ่งที่ต้องย้อนกลับน้อยกว่ามาก ผู้ใช้ได้เห็นงานเร็วขึ้นและบอกเรา',
  ja: '小さな変更はその日のうちにレビューされ、何か壊れても戻す作業がずっと少なくて済むので、皆さんが早く成果を見て、感想を伝えられます。',
};
const MIXED = 'ทีมใช้ pull request ขนาดเล็ก และ review ภายในวันเดียวกัน ผ่าน GitHub Actions';

// The guest reads `lang` captions translated from another language, so the header names the source language.
const lineOf = (lang: Lang, seq: number, text: string) =>
  captionLine('finalTranslated', { seq, text, lang, from: lang === 'en' ? 'de' : 'en' });

const stateOf = (lang: Lang, overrides: Partial<CaptionsState>) =>
  captionsState('pausedLeftApp', {
    state: 'live',
    pausedBy: null,
    speakerName: SPEAKER,
    listening: [lang === 'en' ? 'de' : 'en'],
    ...overrides,
  });

// The live page with no Q&A card, so the captions are the controls under test.
// The logo is stubbed out: the sample's image URL does not load in a component test and shows a broken-image icon.
const sample = guestView('live', { room: null });
const view = { ...sample, look: { ...sample.look, logo: null } };

type Mount = Parameters<Parameters<typeof test>[2]>[0]['mount'];

type Step = {
  file: string;
  word: string;
  size: { width: number; height: number };
  state: Partial<CaptionsState>;
  lines: 'short' | 'long' | 'both' | 'none';
};

// Every state the captions show, in portrait and landscape. The screenshot tests and the fit/template tests walk this list.
const STEPS: Step[] = [
  { file: 'captions-strip', word: 'Strip', size: PORTRAIT, state: {}, lines: 'short' },
  { file: 'captions-long-line', word: 'LongLine', size: PORTRAIT, state: {}, lines: 'long' },
  {
    file: 'captions-status-speaker-paused',
    word: 'StatusSpeakerPaused',
    size: PORTRAIT,
    state: { state: 'paused', pausedBy: 'speaker' },
    lines: 'none',
  },
  {
    file: 'captions-status-left-app',
    word: 'StatusLeftApp',
    size: PORTRAIT,
    state: { state: 'paused', pausedBy: 'leftApp' },
    lines: 'none',
  },
  {
    file: 'captions-status-reconnecting',
    word: 'StatusReconnecting',
    size: PORTRAIT,
    state: { state: 'reconnecting' },
    lines: 'none',
  },
  { file: 'captions-landscape', word: 'Landscape', size: LANDSCAPE, state: {}, lines: 'both' },
];

const linesFor = (lang: Lang, which: Step['lines']) => {
  const short = lineOf(lang, 1, SHORT[lang]);
  const long = lineOf(lang, which === 'both' ? 2 : 1, LONG[lang]);
  if (which === 'short') return [short];
  if (which === 'long') return [long];
  if (which === 'both') return [short, long];
  return [];
};

// The real guest shell (header, slide, captions strip or landscape layer) with the fake caption source, reading `lang`.
async function openStep(mount: Mount, page: Page, lang: Lang, step: Step) {
  await page.setViewportSize(step.size);
  const component = await mount(
    <GuestLanguageContext value={lang}>
      <GuestFollowingHarness
        view={view}
        status="live"
        captionsState={stateOf(lang, step.state)}
        lines={linesFor(lang, step.lines)}
      />
    </GuestLanguageContext>,
    { hooksConfig: { lang } },
  );
  if (step.size === PORTRAIT) await expect(page.getByTestId(IDS.guestStrip)).toBeVisible();
  if (step.lines !== 'none') await expect(page.getByTestId(IDS.guestLine).first()).toBeVisible();
  if (step.state.state === 'reconnecting')
    await expect(page.getByTestId(IDS.guestReconnecting)).toBeVisible();
  if (step.state.pausedBy === 'speaker')
    await expect(page.getByTestId(IDS.guestPaused)).toBeVisible();
  if (step.state.pausedBy === 'leftApp')
    await expect(page.getByTestId(IDS.guestLeftApp)).toBeVisible();
  return component;
}

for (const lang of LANGS) {
  const L = LANG_TITLE[lang];

  test.describe(lang, () => {
    test(`Captions_WhenReadIn${L}_ShouldFitEveryButtonAndChip`, async ({ mount, page }) => {
      for (const step of STEPS) {
        const component = await openStep(mount, page, lang, step);
        await expectEveryControlFits(page);
        await component.unmount();
      }
    });

    test(`Captions_WhenReadIn${L}_ShouldShowNoTemplateText`, async ({ mount, page }) => {
      for (const step of STEPS) {
        const component = await openStep(mount, page, lang, step);
        await expectNoTemplateText(page);
        await expectNoTemplateWords(page);
        await component.unmount();
      }
    });

    for (const step of STEPS) {
      test(`screenshot: Captions_When${step.word}In${L}_ShouldMatchScreenshot`, async ({
        mount,
        page,
      }) => {
        await openStep(mount, page, lang, step);
        await expectEveryControlFits(page);
        await expectNoTemplateWords(page);
        const name = `${step.file}-${lang}.png`;
        if (step.size === LANDSCAPE) await expect(page).toHaveScreenshot(name);
        else await expect(page.getByTestId(IDS.guestStrip)).toHaveScreenshot(name);
      });
    }
  });
}

test('Captions_WhenTheLineMixesThaiAndLatin_ShouldWrapInsideTheStrip', async ({ mount, page }) => {
  await page.setViewportSize(PORTRAIT);
  await mount(
    <GuestLanguageContext value="th">
      <GuestFollowingHarness
        view={view}
        status="live"
        captionsState={stateOf('th', {})}
        lines={[lineOf('th', 1, MIXED)]}
      />
    </GuestLanguageContext>,
    { hooksConfig: { lang: 'th' } },
  );
  await expect(page.getByTestId(IDS.guestLine).first()).toBeVisible();
  const box = await page.getByTestId(IDS.guestStrip).boundingBox();
  const row = await page.getByTestId(IDS.guestLine).first().boundingBox();
  expect(row!.x).toBeGreaterThanOrEqual(box!.x);
  expect(row!.x + row!.width).toBeLessThanOrEqual(box!.x + box!.width);
  await expectEveryControlFits(page);
});
