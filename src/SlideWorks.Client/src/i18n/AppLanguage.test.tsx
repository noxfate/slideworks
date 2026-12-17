import { act, useLayoutEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FixedAppLanguage } from '../test-support/FixedAppLanguage';
import { T } from './T';
import { AppLanguageLayout, useAppLanguage } from './AppLanguage';
import { useT } from './useT';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const langAtAddress = new Map<string, string>();
const TARGETS = ['th', 'ja', 'de', 'yue'];

// Shows the language and the address, with one button per language to switch to.
function Probe() {
  const app = useAppLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  // What <html lang> said when each address was committed, to pin that the language is set before the address changes.
  useLayoutEffect(() => {
    langAtAddress.set(location.pathname, document.documentElement.lang);
  }, [location.pathname]);
  return (
    <>
      <output data-testid="state">{JSON.stringify(location.state)}</output>
      <button data-nav="back" onClick={() => navigate(-1)} />
      <button data-nav="forward" onClick={() => navigate(1)} />
      <p data-testid="probe">
        {`${app.language}|${app.ui}|${location.pathname}${location.search}${location.hash}`}
      </p>
      {TARGETS.map((code) => (
        <button key={code} data-to={code} onClick={() => app.setLanguage(code)} />
      ))}
    </>
  );
}

function setLanguage(code: string) {
  container.querySelector<HTMLButtonElement>(`button[data-to="${code}"]`)?.click();
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  document.documentElement.lang = '';
});

type Entry = string | { pathname: string; state: unknown };

function phoneSpeaks(...tags: string[]) {
  vi.stubGlobal('navigator', { ...navigator, languages: tags });
}

function renderRoutes(route: string, history: Entry[] = []) {
  act(() =>
    root.render(
      <MemoryRouter initialEntries={[...history, route]} initialIndex={history.length}>
        <Routes>
          <Route element={<AppLanguageLayout />}>
            <Route path="/join" element={<Probe />} />
            <Route path="/j/:code" element={<Probe />} />
            <Route path="/:code" element={<Probe />} />
            <Route path="/:lang/join" element={<Probe />} />
            <Route path="/:lang/j/:code" element={<Probe />} />
            <Route path="/:lang/:code" element={<Probe />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    ),
  );
}

const press = (nav: 'back' | 'forward') =>
  act(() => container.querySelector<HTMLButtonElement>(`button[data-nav="${nav}"]`)?.click());
const stateShown = () => container.querySelector('[data-testid="state"]')?.textContent;
const shown = () => container.querySelector('[data-testid="probe"]')?.textContent;

describe('AppLanguage', () => {
  it('AppLanguage_WhenPathHasSegment_ShouldWinOverPhone', () => {
    phoneSpeaks('ja');
    renderRoutes('/th/482913');
    expect(shown()).toBe('th|th|/th/482913');
  });

  it('AppLanguage_WhenNoSegment_ShouldTakePhonesFirstCatalogueLanguage', () => {
    phoneSpeaks('ar-EG', 'pt-BR', 'en');
    renderRoutes('/482913');
    expect(shown()).toBe('pt|pt|/482913');
  });

  it('AppLanguage_WhenNoMatch_ShouldBeEnglish', () => {
    phoneSpeaks('sw', 'ar');
    renderRoutes('/482913');
    expect(shown()).toBe('en|en|/482913');
  });

  it('AppLanguage_WhenSegmentZhHant_ShouldMapToZhHant', () => {
    renderRoutes('/zh-hant/j/482913');
    expect(shown()).toBe('zh-Hant|zh-Hant|/zh-hant/j/482913');
    expect(document.documentElement.lang).toBe('zh-Hant');
  });

  it.each([
    ['/482913', '/th/482913'],
    ['/j/482913', '/th/j/482913'],
    ['/join', '/th/join'],
    ['/ja/join', '/th/join'],
  ])('setLanguage_WhenOnGuestRoute_ShouldReplaceSegmentWithoutHistoryEntry %s', (from, to) => {
    phoneSpeaks('en');
    renderRoutes(from);

    act(() => setLanguage('th'));

    expect(shown()).toBe(`th|th|${to}`);
  });

  it('setLanguage_WhenOnGuestRoute_ShouldReplaceTheHistoryEntryAndKeepItsState', () => {
    renderRoutes('/482913', ['/join']);
    act(() => setLanguage('th'));
    expect(shown()).toBe('th|th|/th/482913');

    press('back');
    expect(shown()).toContain('|/join');

    press('forward');
    expect(shown()).toBe('th|th|/th/482913');
  });

  it('setLanguage_WhenOnGuestRoute_ShouldKeepLocationState', () => {
    renderRoutes('/482913', [{ pathname: '/join', state: { retry: '482913' } }]);
    press('back');
    expect(stateShown()).toBe('{"retry":"482913"}');
    act(() => setLanguage('ja'));
    expect(shown()).toBe('ja|ja|/ja/join');
    expect(stateShown()).toBe('{"retry":"482913"}');
  });

  it('setLanguage_WhenOnGuestRoute_ShouldSetHtmlLangBeforeTheAddressChanges', () => {
    renderRoutes('/482913');

    act(() => setLanguage('th'));

    expect(langAtAddress.get('/th/482913')).toBe('th');
  });

  it('T_WhenNoProvider_ShouldRenderEnglish', () => {
    act(() =>
      root.render(
        <T
          text="Sent to <b>{presenter}</b> as"
          values={{ presenter: 'Sam' }}
          components={{ b: <strong /> }}
        />,
      ),
    );
    expect(container.innerHTML).toBe('Sent to <strong>Sam</strong> as');
  });

  it('setLanguage_WhenOnGuestRoute_ShouldKeepSearchAndHash', () => {
    renderRoutes('/j/482913?x=1#top');

    act(() => setLanguage('ja'));

    expect(shown()).toBe('ja|ja|/ja/j/482913?x=1#top');
  });

  it('setLanguage_WhenMidAsk_ShouldKeepThePathsCode', () => {
    renderRoutes('/th/j/482913');

    act(() => setLanguage('de'));

    expect(shown()).toBe('de|de|/de/j/482913');
  });

  it('setLanguage_WhenNoLangRoute_ShouldStillUpdateLanguage', () => {
    act(() =>
      root.render(
        <FixedAppLanguage language="th">
          <Probe />
        </FixedAppLanguage>,
      ),
    );
    expect(shown()).toBe('th|th|/');

    act(() => setLanguage('ja'));

    expect(shown()).toBe('ja|ja|/');
    expect(document.documentElement.lang).toBe('ja');
  });

  it('setLanguage_WhenYue_ShouldReadZhHantAndSetLangYue', () => {
    renderRoutes('/482913');

    act(() => setLanguage('yue'));

    expect(shown()).toBe('yue|zh-Hant|/yue/482913');
    expect(document.documentElement.lang).toBe('yue');
  });

  it('setLanguage_WhenNoProvider_ShouldThrowANamedError', () => {
    function Bare() {
      const app = useAppLanguage();
      try {
        app.setLanguage('th');
      } catch (error) {
        return <p>{(error as Error).name}</p>;
      }
      return null;
    }
    act(() => root.render(<Bare />));
    expect(container.textContent).toBe('NoAppLanguageProviderError');
  });

  it('useT_WhenNoProvider_ShouldReturnEnglish', () => {
    function Text() {
      const t = useT();
      return (
        <p data-testid="text">
          {t('Send {count, plural, one {# question} other {# questions}}', { count: 2 })}
        </p>
      );
    }
    act(() => root.render(<Text />));
    expect(container.textContent).toBe('Send 2 questions');
  });
});
