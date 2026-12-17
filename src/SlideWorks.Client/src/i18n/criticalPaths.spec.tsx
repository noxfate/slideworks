import { test, expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';
import {
  CATALOGUE_LANGUAGES,
  createI18n,
  languageName,
  relativeMinutes,
  theCatalogue,
  uiLanguageOf,
} from '@slideworks/core/i18n';
import { AppRoutes } from '../AppRoutes';
import { CAPTIONS_TEST_IDS as CAPTIONS } from '../captions/testIds';
import { GuestLanguageContext } from '../guest/language/GuestLanguageContext';
import { crampedBoxes } from '../guest/i18nFitBoxes';
import { GUEST_TEST_IDS, joinCodeBoxTestId } from '../guest/testIds';
import { POLL_CARD_TEST_IDS as POLL, pollOptionTestId } from '../polls/testIds';
import { PollAnswerFixture } from '../polls/guest/PollAnswerFixture';
import { PollCard } from '../polls/guest/PollCard';
import { AskBar } from '../qa/guest/AskBar';
import { askLanguageNote } from '../qa/guest/askLanguageNote';
import { AskSheet } from '../qa/guest/AskSheet';
import { AskSheetFixture } from '../qa/guest/AskSheetFixture';
import { QuestionList } from '../qa/guest/QuestionList';
import { QuestionsFixture } from '../qa/guest/QuestionsFixture';
import {
  QA_ASK_SHEET_TEST_IDS as SHEET,
  QA_LIST_TEST_IDS,
  questionSentAsTestId,
} from '../qa/testIds';
import { captionLine, captionsState } from '../test-support/fixtures/captions';
import { guestView } from '../test-support/fixtures/guestStates';
import { pollActivity } from '../test-support/fixtures/pollStates';
import { guestQuestionExample, guestQuestions } from '../test-support/fixtures/qaStates';
import { LocationProbe } from '../test-support/LocationProbe';
import { GuestFollowingHarness } from '../test-support/listen/GuestFollowingHarness';
import { stubApi } from '../test-support/stubApi';
import { stubDeckHub } from '../test-support/stubDeckHub';
import { stubQuestionsApi } from '../test-support/stubQuestionsApi';

// The four paths a guest must be able to finish, walked in every catalogue language (D9, D10, D13, D15), and once more
// in the pseudo-language to list every word that skipped `t`.
test.use({ viewport: { width: 390, height: 844 } });

type Mount = Parameters<Parameters<typeof test>[2]>[0]['mount'];
type Mounted = Awaited<ReturnType<Mount>>;
type Walk = { mount: Mount; page: Page; lang: string };
type Path = 'join' | 'follow' | 'ask' | 'vote';

const PSEUDO = 'x-pseudo';
const CODE = '482913';
const PRESENTER = 'Sam Rivera';
const SENDER = 'Noor';
const TYPED = 'ใช้ API ของ Slack ได้ไหม?';
const MIXED =
  'ใช้ API ของ Slack ได้ไหม และ Webhook ต้องตั้งค่าอย่างไรบน GitHub Actions กับ Kubernetes cluster ของเรา';

const VIEW = guestQuestions('view');
const OWN = { ...guestQuestionExample('ownSentAs'), number: 20 };
const LIVE = { state: 'live', pausedBy: null } as const;
const OPEN_POLL = pollActivity('open', {
  pick: 'one',
  max: null,
  results: 'live',
  roomSeesCounts: true,
});
const POLL_PICK = 1;

// Words the walks may show that are not ours: the user's own content, from named fields only (never the whole fixture,
// whose template, palette, font and language-catalogue strings would hide a word that skipped `t`).
function userStrings(): Set<string> {
  const found = new Set<string>();
  const add = (value: string | null | undefined) => {
    if (value) found.add(value);
  };
  // The slide's own text: every string of its slots except the slot that only says how the items appear.
  const slide = (value: unknown, key = '') => {
    if (key === 'reveal') return;
    if (typeof value === 'string') add(value);
    else if (Array.isArray(value)) value.forEach((item) => slide(item));
    else if (value && typeof value === 'object')
      Object.entries(value).forEach(([name, item]) => slide(item, name));
  };
  const view = guestView('live');
  add(view.deckTitle);
  add(view.presenterName);
  slide(view.state.current?.slots);
  for (const question of [...VIEW.questions, OWN]) {
    add(question.text);
    add(question.name);
    add(question.sentAs?.text);
    // Minutes and language names come from Intl, in the reader's language, not from a table of ours.
    add(relativeMinutes(question.ageMinutes, 'en'));
  }
  add(OPEN_POLL.question);
  OPEN_POLL.options.forEach(add);
  add(captionLine('finalTranslated').text);
  // The slide is drawn in the deck's own language (ScreenLanguage), so its footer's draft chip is the deck's word, not
  // the reader's.
  add(
    createI18n(uiLanguageOf(view.translations?.primary ?? 'en')).t('Draft', { context: 'stamp' }),
  );
  // A language's name comes from Intl, in the reader's language, not from a table of ours.
  CATALOGUE_LANGUAGES.forEach((code) => add(languageName(code, 'en')));
  [PRESENTER, SENDER, TYPED, CODE].forEach(add);
  return found;
}
const USER = userStrings();

// English sentences whose translation in the language differs: one of them shown as it is, is a leak.
function leakKeys(lang: string): Set<string> {
  const ui = uiLanguageOf(lang);
  const own = theCatalogue[ui] ?? {};
  return new Set(
    Object.keys(theCatalogue.en).filter((key) => own[key] !== undefined && own[key] !== key),
  );
}

type Words = { texts: string[]; labels: string[]; htmlLang: string };

// Every visible text node, and the aria-label, placeholder, title and alt of every visible element.
async function wordsOf(page: Page): Promise<Words> {
  return page.evaluate(() => {
    const visible = (el: Element | null) => {
      if (!el) return false;
      const style = getComputedStyle(el);
      return (
        style.visibility !== 'hidden' && style.display !== 'none' && el.getClientRects().length > 0
      );
    };
    const texts: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = (node.textContent ?? '').trim();
      const parent = node.parentElement;
      if (
        text &&
        parent &&
        !parent.closest('[data-testid="location"]') &&
        !['SCRIPT', 'STYLE'].includes(parent.tagName) &&
        visible(parent)
      )
        texts.push(text);
    }
    const labels: string[] = [];
    for (const el of Array.from(
      document.querySelectorAll('[aria-label],[placeholder],[title],[alt]'),
    )) {
      if (!visible(el)) continue;
      for (const name of ['aria-label', 'placeholder', 'title', 'alt']) {
        const value = el.getAttribute(name);
        if (value?.trim()) labels.push(value.trim());
      }
    }
    return { texts, labels, htmlLang: document.documentElement.lang };
  });
}

// A word of ours that stayed English, a template that was never formatted, and the document's language.
async function expectNoLeakOrTemplate(page: Page, lang: string) {
  const { texts, labels, htmlLang } = await wordsOf(page);
  const shown = [...texts, ...labels];
  expect(shown.filter((text) => /[{}#]/.test(text) && !USER.has(text))).toEqual([]);
  if (lang !== 'en') {
    const keys = leakKeys(lang);
    expect(shown.filter((text) => keys.has(text) && !USER.has(text))).toEqual([]);
  }
  expect(htmlLang).toBe(lang);
}

// What the page shows that has a run of three ASCII letters once the fixtures' own strings are taken out.
function skippedWords({ texts, labels }: Words): string[] {
  const own = [...USER].sort((a, b) => b.length - a.length);
  const left = (text: string) => own.reduce((rest, word) => rest.split(word).join(' '), text);
  return [...texts, ...labels].filter((text) => /[A-Za-z]{3,}/.test(left(text)));
}

const words = (lang: string) => createI18n(uiLanguageOf(lang)).t;
const real = (lang: string) => lang !== PSEUDO;

// JOIN: type the code, land on the following page.
async function join({ mount, page, lang }: Walk): Promise<Mounted> {
  const view = guestView('live');
  await page.clock.install({ time: 0 });
  const hub = await stubDeckHub(page, { audience: { state: view.state } });
  await stubApi(page, { [`/api/join/${CODE}`]: { json: view } });
  const component = await mount(
    <LocationProbe>
      <AppRoutes />
    </LocationProbe>,
    { hooksConfig: { route: `/${lang}/join`, lang } },
  );
  await expect(page.getByTestId(joinCodeBoxTestId(1))).toBeFocused();
  await page.keyboard.type(CODE);
  await expect(page.getByTestId('location')).toHaveText(new RegExp(`^/${lang}/j/${CODE}$`, 'i'));
  await expect(page.getByTestId(GUEST_TEST_IDS.joined)).toBeVisible();
  // A network wait: the intro's timer starts once the hub answers the join.
  await expect.poll(() => hub.audienceJoins.length, { timeout: 15_000 }).toBeGreaterThan(0);
  await page.clock.runFor(2100);
  await expect(page.getByTestId(GUEST_TEST_IDS.following)).toBeVisible();
  await expect(page.getByTestId(GUEST_TEST_IDS.deckTitle)).toBeVisible();
  return component;
}

// Lines that are known to overflow the strip, as `${lang}: ${first words}`, with the file that owns the fix.
const KNOWN_CLIPPED: { lang: string; file: string; owner: string }[] = [];

// FOLLOW: a caption line arrives; the strip shows it and holds it (DOM only: the listen area has its own shots).
async function follow({ mount, page, lang }: Walk): Promise<Mounted> {
  const line = captionLine('finalTranslated', { lang: real(lang) ? lang : 'en' });
  const component = await mount(
    <GuestLanguageContext value={lang}>
      <GuestFollowingHarness
        view={guestView('live')}
        status="live"
        captionsState={captionsState('pausedLeftApp', { ...LIVE, listening: [line.lang] })}
        lines={[line]}
      />
    </GuestLanguageContext>,
    { hooksConfig: { lang } },
  );
  await expect(page.getByTestId(CAPTIONS.guestStrip)).toBeVisible();
  await expect(page.getByTestId(CAPTIONS.guestStrip)).toContainText(line.text);
  return component;
}

async function stripOverflow(page: Page): Promise<boolean> {
  return page
    .getByTestId(CAPTIONS.guestStrip)
    .evaluate((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
}

const sheet = (
  open: boolean,
  handlers: { onAsk?: (text: string, name: string | null) => void; onShow?: () => void } = {},
) => (
  <QuestionsFixture
    room={VIEW.room}
    questions={VIEW.questions}
    mine={VIEW.mine}
    onAsk={handlers.onAsk}
  >
    <AskSheetFixture open={open} onShow={handlers.onShow}>
      <div
        style={{
          width: 360,
          padding: 16,
          background: 'var(--sw-night)',
          height: 700,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ flex: 1 }}>{open ? null : <QuestionList presenter={PRESENTER} />}</div>
        <AskBar />
        <AskSheet presenter={PRESENTER} />
      </div>
    </AskSheetFixture>
  </QuestionsFixture>
);

const withOwn = (
  <QuestionsFixture room={VIEW.room} questions={[OWN, ...VIEW.questions]} mine={VIEW.mine}>
    <AskSheetFixture>
      <div
        style={{
          width: 360,
          padding: 16,
          background: 'var(--sw-night)',
          height: 700,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <QuestionList presenter={PRESENTER} />
        <AskBar />
      </div>
    </AskSheetFixture>
  </QuestionsFixture>
);

// The sheet's line about the speaker's language, whole, as the reader's catalogue words it: the same-language sentence
// or the other-language one, with the language named by Intl in the reader's language.
function languageNote(lang: string): string {
  const ui = uiLanguageOf(lang);
  const t = words(lang);
  const values = { presenter: PRESENTER, language: languageName(VIEW.speakerLanguage, ui) };
  const text =
    askLanguageNote(lang, VIEW.speakerLanguage) === 'same'
      ? t('{presenter} reads questions in <b>{language}</b>, the same as you.', values)
      : t(
          "{presenter} reads questions in <b>{language}</b>. Write in any language: after you send, you'll see how it reads for {presenter}.",
          values,
        );
  return text.replace(/<\/?b>/g, '');
}

// ASK: the guest opens the sheet from the Ask button, it names the speaker's language, a question is sent, the list shows
// how it reads for the speaker.
async function ask({ mount, page, lang }: Walk): Promise<Mounted> {
  await stubQuestionsApi(page, { view: VIEW });
  const asked: string[] = [];
  let shown = 0;
  const handlers = { onAsk: (text: string) => void asked.push(text), onShow: () => void shown++ };
  const component = await mount(sheet(false, handlers), { hooksConfig: { lang } });
  await page.getByTestId(QA_LIST_TEST_IDS.ask).click();
  await expect.poll(() => shown).toBe(1);
  await component.update(sheet(true, handlers));
  await expect(page.getByTestId(SHEET.title)).toBeVisible();
  if (real(lang)) {
    await expect(page.getByTestId(SHEET.title)).toHaveText(words(lang)('Ask a question'));
    await expect(page.getByTestId(SHEET.languageNote)).toHaveText(languageNote(lang));
  }
  await page.getByTestId(SHEET.text).fill(TYPED);
  await page.getByTestId(SHEET.send).click();
  await expect.poll(() => asked).toEqual([TYPED]);
  await component.update(withOwn);
  const box = page.getByTestId(questionSentAsTestId(OWN.number));
  await expect(box).toBeVisible();
  if (real(lang))
    await expect(box.locator('small')).toContainText(
      words(lang)('Sent to {presenter} as', { presenter: PRESENTER }),
    );
  await expect(box).toContainText(OWN.sentAs?.text ?? '');
  return component;
}

const card = (props: Parameters<typeof PollAnswerFixture>[0]['onToggle'], answered: boolean) => (
  <PollAnswerFixture
    picks={answered ? [POLL_PICK] : []}
    mine={answered ? { picks: [POLL_PICK], revision: 1 } : null}
    onToggle={props}
  >
    <PollCard activity={OPEN_POLL} presenter={PRESENTER} />
  </PollAnswerFixture>
);

// VOTE: tap an option, and the card shows the answer is kept.
async function vote({ mount, page, lang }: Walk): Promise<Mounted> {
  const tapped: number[] = [];
  const component = await mount(
    card((position) => void tapped.push(position), false),
    { hooksConfig: { lang } },
  );
  await expect(page.getByTestId(POLL.card)).toBeVisible();
  await page.getByTestId(pollOptionTestId(POLL_PICK)).click();
  await expect.poll(() => tapped).toEqual([POLL_PICK]);
  await component.update(card(undefined, true));
  await expect(page.getByTestId(POLL.sent)).toBeVisible();
  return component;
}

const WALKS: Record<Path, (walk: Walk) => Promise<Mounted>> = { join, follow, ask, vote };
const PATHS = Object.keys(WALKS) as Path[];

for (const lang of CATALOGUE_LANGUAGES) {
  test.describe(lang, () => {
    test('Join_WhenCodeTyped_ShouldReachTheTalk', async ({ mount, page }) => {
      await join({ mount, page, lang });
    });

    test('Follow_WhenCaptionArrives_ShouldShowItWithoutOverflow', async ({ mount, page }) => {
      await follow({ mount, page, lang });
      const clipped = await stripOverflow(page);
      const known = KNOWN_CLIPPED.some((entry) => entry.lang === lang);
      expect(clipped).toBe(known);
      const { texts, labels } = await wordsOf(page);
      expect([...texts, ...labels].filter((text) => /[{}#]/.test(text))).toEqual([]);
    });

    test('Ask_WhenSent_ShouldShowSentToSamAs', async ({ mount, page }) => {
      await ask({ mount, page, lang });
    });

    test('Vote_WhenOptionTapped_ShouldShowTheKeptAnswer', async ({ mount, page }) => {
      await vote({ mount, page, lang });
    });

    // The walks one after the other, each read for a word left in English, a template, and the document's language.
    for (const path of PATHS) {
      test(`Paths_WhenWalked_ShouldShowNoEnglishLeakOrTemplateText: ${path}`, async ({
        mount,
        page,
      }) => {
        await WALKS[path]({ mount, page, lang });
        await expectNoLeakOrTemplate(page, lang);
        // The join page's mirrored slide is deck content and is fit-checked with the guest shell.
        if (path === 'ask' || path === 'vote')
          expect(await crampedBoxes(page), `${path} in ${lang}`).toEqual([]);
      });
    }

    for (const path of ['join', 'ask', 'vote'] as const) {
      test(`screenshot: ${path[0].toUpperCase()}${path.slice(1)}_WhenWalked_ShouldMatchScreenshot`, async ({
        mount,
        page,
      }) => {
        await WALKS[path]({ mount, page, lang });
        await expect(page).toHaveScreenshot(`criticalPaths-${path}-${lang}.png`);
      });
    }
  });
}

test('Paths_WhenReaderIsYue_ShouldKeepLangYueAndShowZhHantWords', async ({ mount, page }) => {
  await vote({ mount, page, lang: 'yue' });
  const { htmlLang } = await wordsOf(page);
  expect(htmlLang).toBe('yue');
  await expect(page.getByTestId(POLL.sent)).toContainText(createI18n('zh-Hant').t('Answer sent'));
});

test('Ask_WhenQuestionMixesThaiAndLatin_ShouldNotOverflow', async ({ mount, page }) => {
  await stubQuestionsApi(page, { view: VIEW });
  await mount(sheet(true), { hooksConfig: { lang: 'th' } });
  await page.getByTestId(SHEET.text).fill(MIXED);
  // The one-line box scrolls its own text sideways by design; every other box holds its words.
  expect((await crampedBoxes(page)).filter((box) => !box.startsWith(`${SHEET.text}:`))).toEqual([]);
});

// Words found on the paths in the pseudo-language that never went through `t`: the text, the file that shows it, and the
// task that owns the area.
const KNOWN_SKIPPED: { text: string; file: string; owner: string }[] = [];

test('PseudoPass_WhenWalked_ShouldListExactlyTheKnownSkippedWords', async ({ mount, page }) => {
  const found = new Set<string>();
  for (const path of PATHS) {
    const component = await WALKS[path]({ mount, page, lang: PSEUDO });
    const shown = await wordsOf(page);
    // The pseudo-language is really on: our words carry its padding.
    expect(
      [...shown.texts, ...shown.labels].some((text) => text.includes('~')),
      path,
    ).toBe(true);
    skippedWords(shown).forEach((text) => found.add(text));
    await component.unmount();
  }
  expect([...found].sort()).toEqual(KNOWN_SKIPPED.map((entry) => entry.text).sort());
});
