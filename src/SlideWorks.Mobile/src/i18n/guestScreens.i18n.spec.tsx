import { createI18n, type UiLanguage } from '@slideworks/core/i18n';
import { languageFiles, sourceFiles } from '@slideworks/core/i18n/catalogue/files';
import { useCameraPermissions } from 'expo-camera';
import { act, cleanup, fireEvent, screen } from 'expo-router/testing-library';
import { Platform } from 'react-native';
import type { NativeVoice } from '../../modules/live-speech/src/LiveSpeech.types';
import { AppListenSheet } from '../listen/AppListenSheet';
import { BetterVoiceSheet } from '../listen/BetterVoiceSheet';
import { EarpieceExplainer } from '../listen/EarpieceExplainer';
import { HeadphonesToast } from '../listen/HeadphonesToast';
import { MiniPlayer, miniPlayerTestIds } from '../listen/MiniPlayer';
import { PlaysOnChips } from '../listen/PlaysOnChips';
import { links } from '../links';
import { HOSTED_SERVER } from '../links';
import { JoinStates } from '../screens/join/JoinScreen';
import {
  JOIN_REFUSALS,
  REFUSAL_ADVICE,
  spacedCode,
  type JoinRefusal,
} from '../screens/join/refusals';
import { guestScreenTestIds } from '../screens/guest/testIds';
import { joinTestIds } from '../screens/join/testIds';
import { scanTestIds } from '../screens/scan/testIds';
import { joinCardTestIds } from '../screens/home/joinTestIds';
import { homeTestIds } from '../screens/home/testIds';
import { anAudienceState, aJoinSummary } from '../test-support/builders';
import { fakeApi } from '../test-support/fakeApi';
import { fakeHub } from '../test-support/fakeHub';
import { fakeAppListen, FakeAppListenProvider } from '../test-support/listen/fakeAppListen';
import { renderApp } from '../test-support/renderApp';
import { renderScreen } from '../test-support/renderScreen';
import type { ReactElement } from 'react';
import type { AppListen } from '../listen/types';

// Native has no screenshot tests (D25): every guest screen is rendered in en, de, th and ja, and every string the screen
// puts in front of a guest (text, accessibility labels and hints, placeholders, titles) is read from the render tree and
// checked against the catalogue files.

type ReactTestRendererJSON =
  NonNullable<ReturnType<typeof screen.toJSON>> extends infer R
    ? R extends unknown[]
      ? R[number]
      : R
    : never;

const LANGS = ['en', 'de', 'th', 'ja'] as const;
const OTHER_LANGS = LANGS.filter((lang) => lang !== 'en');
const LANGUAGE_WORD: Record<string, string> = {
  en: 'English',
  de: 'German',
  th: 'Thai',
  ja: 'Japanese',
};

type Catalogue = Record<string, string>;

// The English sentences of the native guest screens: the common words and the two native areas.
const englishKeys: string[] = sourceFiles
  .filter((source) => source.globs.length === 0 || source.globs.some((g) => g.includes('Mobile')))
  .flatMap((source) => Object.keys(source.keys))
  .map((key) => key.split('_')[0]);

// The literal text between a template's arguments. An argument is a {name} or a whole ICU block such as
// {total, plural, one {# digit} other {# digits}}, nested braces included, so plural templates get a pattern too.
function literalParts(template: string): string[] {
  const parts: string[] = [''];
  let depth = 0;
  for (const char of template) {
    if (char === '{') {
      if (depth === 0) parts.push('');
      depth += 1;
    } else if (char === '}' && depth > 0) {
      depth -= 1;
    } else if (depth === 0) {
      parts[parts.length - 1] += char;
    }
  }
  return parts;
}

// A template as a pattern for the text it makes once filled in.
function patternOf(template: string, minLength: number): RegExp | null {
  const parts = literalParts(template.replace(/<\/?[a-z]+>/g, ''));
  if (parts.join('').trim().length < minLength) return null;
  const escaped = parts.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`^${escaped.join('.+')}$`);
}

type Matcher = (text: string) => boolean;
function matcherFor(templates: string[], minLength = 6): Matcher {
  const exact = new Set(templates.filter((t) => !t.includes('{') && !t.includes('<')));
  const patterns = templates
    .map((template) => patternOf(template, minLength))
    .filter((p): p is RegExp => p !== null);
  return (text) => exact.has(text) || patterns.some((p) => p.test(text));
}

// The English a language has a translation for: keys whose translation is not the English itself.
function translatedBase(catalogue: string): Catalogue {
  const file = languageFiles[catalogue] as Catalogue;
  const translated: Catalogue = {};
  for (const key of Object.keys(file)) {
    const base = key.split('_')[0];
    if (englishKeys.includes(base) && file[key] !== base && file[key].trim() !== '') {
      translated[base] = file[key];
    }
  }
  return translated;
}

const englishMatcher = (catalogue: string) =>
  matcherFor(Object.keys(translatedBase(catalogue)).filter((key) => key.length > 0));
const translationMatcher = (catalogue: string) =>
  matcherFor(Object.values(translatedBase(catalogue)), 2);
const allEnglishMatcher = matcherFor(englishKeys);

// Every string the render tree shows a guest.
const SHOWN_PROPS = ['accessibilityLabel', 'accessibilityHint', 'placeholder', 'title'];
function shownStrings(tree: ReactTestRendererJSON | ReactTestRendererJSON[] | null): string[] {
  const out: string[] = [];
  const visit = (node: ReactTestRendererJSON | string) => {
    if (typeof node === 'string') {
      if (node.trim() !== '') out.push(node.trim());
      return;
    }
    for (const prop of SHOWN_PROPS) {
      const value = node.props[prop];
      if (typeof value === 'string' && value.trim() !== '') out.push(value.trim());
    }
    node.children?.forEach(visit);
  };
  if (tree) [tree].flat().forEach(visit);
  return out;
}

// The Text children a Text node puts together read as one sentence ("No live presentation uses " + "123 456" + ".").
function sentencesOf(tree: ReactTestRendererJSON | ReactTestRendererJSON[] | null): string[] {
  const out: string[] = [];
  const textOf = (node: ReactTestRendererJSON | string): string =>
    typeof node === 'string' ? node : (node.children ?? []).map(textOf).join('');
  const visit = (node: ReactTestRendererJSON | string) => {
    if (typeof node === 'string') return;
    if (node.type === 'Text') {
      const text = textOf(node).replace(/\s+/g, ' ').trim();
      if (text !== '') out.push(text);
      return;
    }
    node.children?.forEach(visit);
  };
  if (tree) [tree].flat().forEach(visit);
  return out;
}

// noWordsIn: languages whose wording of this screen's few words is the English itself, so no translated word can show.
// settle: ends what run left held open (a pending permission request), after the render has been read.
type Scenario = {
  name: string;
  run(lang: string): Promise<void>;
  settle?(): Promise<void>;
  noWordsIn?: string[];
};

const code = '123456';
const joined = (phase: 'lobby' | 'live' | 'ended', offline = false) =>
  ({
    status: 'joined',
    view: aJoinSummary({ deckTitle: 'Ship smaller' }),
    state:
      phase === 'live'
        ? anAudienceState({ phase, seq: 3, current: { index: 3, count: 12 } })
        : anAudienceState({ phase, seq: 1, current: null }),
    offline,
  }) as const;

const joinStates = (talk: Parameters<typeof JoinStates>[0]['talk']) => (lang: string) =>
  renderScreen(<JoinStates code={code} origin={HOSTED_SERVER} talk={talk} />, { lang }).then(
    () => undefined,
  );

const denied = { status: 'denied', granted: false, canAskAgain: true, expires: 'never' };
const camera = (
  jest.requireMock('expo-camera') as { __test: { emitScan(data: string, type?: string): void } }
).__test;
const defaultPermissions = jest.mocked(useCameraPermissions).getMockImplementation();
const permissions = (state: object) =>
  jest
    .mocked(useCameraPermissions)
    .mockReturnValue([state as never, jest.fn(async () => state) as never, jest.fn() as never]);

const voice = (over: Partial<NativeVoice> = {}): NativeVoice => ({
  id: 'th-compact',
  name: 'Kanya',
  locale: 'th-TH',
  quality: 'default',
  needsDownload: false,
  requiresNetwork: false,
  ...over,
});
const enhancedVoice = voice({ id: 'th-enhanced', quality: 'enhanced', needsDownload: true });

const withListen =
  (ui: ReactElement, overrides: Partial<AppListen> = {}) =>
  (lang: string) =>
    renderScreen(
      <FakeAppListenProvider value={fakeAppListen(overrides)}>{ui}</FakeAppListenProvider>,
      { lang },
    ).then(() => undefined);

const onPlatform =
  (os: 'android' | 'ios', run: (lang: string) => Promise<void>) => (lang: string) => {
    jest.replaceProperty(Platform, 'OS', os);
    return run(lang);
  };

const BUDS = { id: 'bt-1', kind: 'headphones', name: 'Pixel Buds' } as const;
const SPEAKER = { id: 'spk', kind: 'loudspeaker', name: 'Phone speaker' } as const;

const liveJoin = () => {
  const hub = fakeHub();
  hub.respond(
    'JoinAudience',
    anAudienceState({ phase: 'live', seq: 3, current: { index: 3, count: 12 } }),
  );
  const api = fakeApi({
    [`GET /api/join/${code}`]: aJoinSummary({
      deckTitle: 'Ship smaller',
      state: anAudienceState({ phase: 'live', seq: 3, current: { index: 3, count: 12 } }),
    }),
  });
  return { hub, api };
};

const REFUSAL_REPLY: Record<JoinRefusal, { status: number; body: { error: JoinRefusal } }> = {
  no_session: { status: 404, body: { error: 'no_session' } },
  too_many_attempts: { status: 429, body: { error: 'too_many_attempts' } },
};
const REFUSAL_TEST_ID: Record<JoinRefusal, string> = {
  no_session: joinTestIds.noSession,
  too_many_attempts: joinTestIds.tooManyAttempts,
};

// Types the code on the home keypad, as a guest does: the sixth digit opens the join screen, which the server refuses.
async function refusedByTheServer(lang: string, refusal: JoinRefusal) {
  fakeHub();
  await renderApp({
    api: fakeApi({ [`GET /api/join/${code}`]: REFUSAL_REPLY[refusal] }),
    lang,
  });
  await screen.findByTestId(homeTestIds.root);
  for (const digit of code) {
    await fireEvent.press(screen.getByTestId(joinCardTestIds.key(Number(digit))));
  }
  await screen.findByTestId(REFUSAL_TEST_ID[refusal]);
}

// Holds the camera's permission request open until settle() answers it.
let answerPermission: (() => void) | null = null;

const SCENARIOS: Scenario[] = [
  {
    name: 'JoinCard_WhenEmpty',
    run: async (lang) => {
      await renderApp({ api: fakeApi(), lang });
      await screen.findByTestId(homeTestIds.root);
      screen.getByTestId(joinCardTestIds.key(5));
    },
  },
  {
    name: 'JoinCard_WhenCodeBeingTyped',
    run: async (lang) => {
      await renderApp({ api: fakeApi(), lang });
      await screen.findByTestId(homeTestIds.root);
      for (const digit of '48') {
        await fireEvent.press(screen.getByTestId(joinCardTestIds.key(Number(digit))));
      }
    },
  },
  ...JOIN_REFUSALS.map((refusal): Scenario => ({
    name: `JoinCard_WhenTheServerRefusesTheCode_${refusal}`,
    run: (lang) => refusedByTheServer(lang, refusal),
  })),
  { name: 'JoinScreen_WhenJoining', run: joinStates({ status: 'joining' }) },
  { name: 'JoinScreen_WhenLobby', run: joinStates(joined('lobby')) },
  { name: 'JoinScreen_WhenLive', run: joinStates(joined('live')) },
  { name: 'JoinScreen_WhenEnded', run: joinStates(joined('ended')) },
  { name: 'JoinScreen_WhenOffline', run: joinStates(joined('live', true)) },
  {
    name: 'JoinScreen_WhenNoTalkAnswersTheCode',
    run: async (lang) => {
      await renderApp({
        url: links.join(code),
        api: fakeApi({ [`GET /api/join/${code}`]: { status: 404, body: { error: 'no_session' } } }),
        lang,
      });
      await screen.findByTestId(joinTestIds.noSession);
    },
  },
  {
    name: 'ScanJoinScreen_WhenCameraRunning',
    run: async (lang) => {
      await renderApp({ url: links.scanJoin(), api: fakeApi(), lang });
      await screen.findByTestId(scanTestIds.camera);
    },
  },
  {
    name: 'ScanJoinScreen_WhenNotATalkScanned',
    run: async (lang) => {
      await renderApp({ url: links.scanJoin(), api: fakeApi(), lang });
      await screen.findByTestId(scanTestIds.camera);
      await act(async () => camera.emitScan('https://example.com'));
      await screen.findByTestId(scanTestIds.notATalk);
    },
  },
  {
    name: 'ScanJoinScreen_WhenCameraDenied',
    run: async (lang) => {
      permissions(denied);
      await renderApp({ url: links.scanJoin(), api: fakeApi(), lang });
      await screen.findByTestId(scanTestIds.denied);
    },
  },
  {
    name: 'ScanJoinScreen_WhenCameraDeniedForGood',
    run: async (lang) => {
      permissions({ ...denied, canAskAgain: false });
      await renderApp({ url: links.scanJoin(), api: fakeApi(), lang });
      await screen.findByTestId(scanTestIds.askAgain);
    },
  },
  {
    name: 'ScanJoinScreen_WhenPermissionIsBeingAsked',
    run: async (lang) => {
      const state = { status: 'undetermined', granted: false, canAskAgain: true };
      const pending = new Promise<object>((resolve) => {
        answerPermission = () => resolve({ ...state, status: 'granted', granted: true });
      });
      const request = jest.fn(() => pending);
      jest
        .mocked(useCameraPermissions)
        .mockReturnValue([state as never, request as never, jest.fn() as never]);
      await renderApp({ url: links.scanJoin(), api: fakeApi(), lang });
      await screen.findByTestId(scanTestIds.loading);
      expect(request).toHaveBeenCalledTimes(1);
    },
    settle: async () => {
      await act(async () => answerPermission?.());
      answerPermission = null;
    },
  },
  {
    name: 'ScanJoinScreen_WhenPermissionAskFails',
    run: async (lang) => {
      const state = { status: 'undetermined', granted: false, canAskAgain: true };
      jest
        .mocked(useCameraPermissions)
        .mockReturnValue([
          state as never,
          (() => Promise.reject(new Error('native failure'))) as never,
          jest.fn() as never,
        ]);
      await renderApp({ url: links.scanJoin(), api: fakeApi(), lang });
      await screen.findByTestId(scanTestIds.requestFailed);
    },
  },
  {
    name: 'GuestRoute_WhenThePageFailsToLoad',
    run: async (lang) => {
      const { api } = liveJoin();
      await renderApp({ url: links.join(code), api, lang });
      await screen.findByTestId(guestScreenTestIds.pageHost);
      const webview = (
        jest.requireMock('react-native-webview') as {
          __test: { propsOf(target?: string): { onError(): void } };
        }
      ).__test;
      await act(async () => webview.propsOf(guestScreenTestIds.pageHost).onError());
      await screen.findByTestId(joinTestIds.offline);
    },
  },
  {
    name: 'GuestRoute_WhenRefused',
    run: async (lang) => {
      fakeHub();
      const api = fakeApi({ [`GET /api/join/${code}`]: REFUSAL_REPLY.no_session });
      await renderApp({ url: links.join(code), api, lang });
      await screen.findByTestId(joinTestIds.noSession);
    },
  },
  {
    name: 'GuestRoute_WhenOpened',
    run: async (lang) => {
      const { api } = liveJoin();
      await renderApp({ url: links.join(code), api, lang });
      await screen.findByTestId(guestScreenTestIds.pageHost);
    },
  },
  {
    name: 'AppListenSheet_WhenVoicesOffered',
    run: withListen(<AppListenSheet />, {
      sheetOpen: true,
      language: 'th',
      voices: [voice(), enhancedVoice],
      voice: voice(),
    }),
  },
  {
    name: 'AppListenSheet_WhenTraditionalChinese',
    run: withListen(<AppListenSheet />, {
      sheetOpen: true,
      language: 'zh-Hant',
      zhHant: 'zh-TW',
      voices: [voice({ id: 'tw', locale: 'zh-TW' })],
      voice: voice({ id: 'tw', locale: 'zh-TW' }),
    }),
  },
  {
    name: 'AppListenSheet_WhenStartFailed',
    run: withListen(<AppListenSheet />, {
      sheetOpen: true,
      voices: [voice()],
      voice: voice(),
      error: 'couldntStart',
    }),
  },
  {
    name: 'AppListenSheet_WhenNoVoice',
    run: withListen(<AppListenSheet />, {
      sheetOpen: true,
      language: 'th',
      voices: [],
      voice: null,
    }),
  },
  {
    name: 'MiniPlayer_WhenPlaying',
    noWordsIn: ['de'],
    run: withListen(<MiniPlayer />, {
      status: 'listening',
      language: 'th',
      voice: voice(),
      playsOn: { kind: 'headphones', id: 'h1', name: 'AirPods' },
    }),
  },
  {
    name: 'MiniPlayer_WhenPaused',
    run: withListen(<MiniPlayer />, {
      status: 'pausedHeadphones',
      language: 'th',
      voice: voice(),
      lastOutput: 'AirPods',
    }),
  },
  {
    name: 'HeadphonesToast_WhenHeadphonesOut',
    run: withListen(<HeadphonesToast />, {
      status: 'pausedHeadphones',
      lastOutput: 'AirPods',
      outputs: [
        { id: 'l', kind: 'loudspeaker', name: 'Loudspeaker' },
        { id: 'e', kind: 'earpiece', name: 'Earpiece' },
      ],
    }),
  },
  {
    name: 'BetterVoiceSheet_WhenOpen',
    run: withListen(<BetterVoiceSheet open />, { language: 'th' }),
  },
  {
    name: 'EarpieceExplainer_WhenAsking',
    run: withListen(<EarpieceExplainer />, {
      pendingOutput: { kind: 'earpiece' },
      earpiece: 'undetermined',
    }),
  },
  {
    name: 'EarpieceExplainer_WhenDenied',
    run: withListen(<EarpieceExplainer />, {
      pendingOutput: { kind: 'earpiece' },
      earpiece: 'denied',
    }),
  },
  {
    name: 'PlaysOnChips_WhenAndroid',
    run: onPlatform('android', withListen(<PlaysOnChips />, { outputs: [BUDS, SPEAKER] })),
  },
  {
    name: 'PlaysOnChips_WhenIos',
    run: onPlatform(
      'ios',
      withListen(<PlaysOnChips />, {
        outputs: [BUDS],
        playsOn: { kind: 'headphones', id: 'bt-1', name: 'Pixel Buds' },
      }),
    ),
  },
];

// Each scenario is rendered once per phone language; its strings are kept for the three checks.
const shown = new Map<string, { strings: string[]; sentences: string[] }>();
async function shownIn(scenario: Scenario, lang: string) {
  const key = `${scenario.name}|${lang}`;
  const known = shown.get(key);
  if (known) return known;
  await scenario.run(lang);
  const tree = screen.toJSON();
  const result = { strings: shownStrings(tree), sentences: sentencesOf(tree) };
  await scenario.settle?.();
  shown.set(key, result);
  return result;
}

const everything = (result: { strings: string[]; sentences: string[] }) => [
  ...new Set([...result.strings, ...result.sentences]),
];

describe.each(SCENARIOS)('$name', (scenario) => {
  afterEach(() => {
    jest.restoreAllMocks();
    if (defaultPermissions)
      jest.mocked(useCameraPermissions).mockImplementation(defaultPermissions);
  });

  for (const lang of OTHER_LANGS) {
    const word = LANGUAGE_WORD[lang];

    it(`GuestScreens_WhenRenderedIn${word}_ShouldShowNoEnglishLeak`, async () => {
      const result = await shownIn(scenario, lang);
      const english = englishMatcher(lang);
      const leaks = everything(result).filter(english);
      expect(leaks).toEqual([]);
    });

    it(`GuestScreens_WhenRenderedIn${word}_ShouldShowNoRawKeyOrTemplate`, async () => {
      const result = await shownIn(scenario, lang);
      const raw = everything(result).filter((text) => /[{}#]|<\/?[a-z]+>/.test(text));
      expect(raw).toEqual([]);
    });

    it(`GuestScreens_WhenRenderedIn${word}_ShouldShowTranslatedWords`, async () => {
      const result = await shownIn(scenario, lang);
      const translated = translationMatcher(lang);
      if (scenario.noWordsIn?.includes(lang)) return;
      expect(everything(result).filter(translated).length).toBeGreaterThan(0);
    });
  }

  it('GuestScreens_WhenRenderedInEnglish_ShouldShowTheEnglishAsToday', async () => {
    const result = await shownIn(scenario, 'en');
    expect(everything(result).filter(allEnglishMatcher).length).toBeGreaterThan(0);
    expect(everything(result).filter((text) => /[{}#]|<\/?[a-z]+>/.test(text))).toEqual([]);
  });

  it('GuestScreens_WhenThePhoneIsCantonese_ShouldShowZhHantWords', async () => {
    const result = await shownIn(scenario, 'yue-HK');
    const strings = everything(result);
    expect(strings.filter(translationMatcher('zh-Hant')).length).toBeGreaterThan(0);
    expect(strings.filter(englishMatcher('zh-Hant'))).toEqual([]);
    expect(strings.filter((text) => /[{}#]|<\/?[a-z]+>/.test(text))).toEqual([]);
  });
});

describe('JoinCard', () => {
  describe.each(OTHER_LANGS)('in %s', (lang) => {
    const word = LANGUAGE_WORD[lang];
    const catalogue = languageFiles[lang] as Catalogue;

    it(`JoinCard_WhenEachRefusalIsShownIn${word}_ShouldWordItIn${word}`, async () => {
      for (const refusal of JOIN_REFUSALS) {
        // The keypad opens the join screen, which shows the server's refusal.
        await refusedByTheServer(lang, refusal);
        const advice = catalogue[REFUSAL_ADVICE[refusal]];
        expect(advice).toBeTruthy();
        const lead = catalogue['No live presentation uses <b>{code}</b>.']
          .replace('{code}', spacedCode(code))
          .replace(/<\/?b>/g, '');
        const expected = refusal === 'no_session' ? `${lead} ${advice}` : advice;
        expect(screen.getByTestId(REFUSAL_TEST_ID[refusal])).toHaveTextContent(expected);
        await cleanup();
      }
    });

    // The join code's two labels hold ICU plurals: they are compared with the catalogue's own formatting.
    it(`JoinCard_WhenRenderedIn${word}_ShouldReadTheCodeInThe${word}Catalogue`, async () => {
      const t = createI18n(lang as UiLanguage).t;
      const total = 6;
      await renderApp({ api: fakeApi(), lang });
      await screen.findByTestId(homeTestIds.root);
      const label = () => screen.getByTestId(joinCardTestIds.code).props.accessibilityLabel;
      const empty = t('Join code, empty, 0 of {total, plural, one {# digit} other {# digits}}', {
        total,
      });
      expect(empty).not.toMatch(/digits|[{}#]/);
      expect(label()).toBe(empty);
      for (const digit of '48') {
        await fireEvent.press(screen.getByTestId(joinCardTestIds.key(Number(digit))));
      }
      const typed = t(
        'Join code, {digits}, {count} of {total, plural, one {# digit} other {# digits}}',
        { digits: '4 8', count: 2, total },
      );
      expect(typed).not.toMatch(/digits|[{}#]/);
      expect(label()).toBe(typed);
    });
  });
});

describe('GuestRoute', () => {
  // The guest route has no native header by design: app/_layout.tsx:61 sets headerShown: false on join/[code] ("The
  // guest page fills the screen"), so its title ("Live talk") and its back arrow are never drawn. The test reads the
  // title from the catalogue and checks it is not on the screen in any language, and that the route renders.
  it.each(LANGS)('GuestRoute_WhenOpenedIn_%s_ShouldDrawNoNativeHeader', async (lang) => {
    const { api } = liveJoin();
    await renderApp({ url: links.join(code), api, lang });
    await screen.findByTestId(guestScreenTestIds.pageHost);
    const title = createI18n(lang as UiLanguage).t('Live talk');
    expect(title).toBeTruthy();
    expect(screen.queryByText(title)).toBeNull();
    expect(screen.queryByText('Live talk')).toBeNull();
  });
});

describe('MiniPlayer', () => {
  it('MiniPlayer_WhenTheVoiceNameIsLatinInAThaiApp_ShouldKeepTheNameAsIs', async () => {
    await withListen(<MiniPlayer />, {
      status: 'listening',
      language: 'th',
      voice: voice({ name: 'Kanya' }),
      playsOn: { kind: 'headphones', id: 'h1', name: 'AirPods' },
    })('th');

    const label = screen.getByTestId(miniPlayerTestIds.label);
    expect(label).toHaveTextContent(/Kanya/);
    expect(label).toHaveTextContent(/AirPods/);
  });
});
