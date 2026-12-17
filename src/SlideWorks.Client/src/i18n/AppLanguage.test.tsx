import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FixedAppLanguage } from '../test-support/FixedAppLanguage';
import { AppLanguageLayout, useAppLanguage } from './AppLanguage';
import { useT } from './useT';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TARGETS = ['th', 'ja', 'de', 'yue'];

// Shows the language and the address, with one button per language to switch to.
function Probe() {
  const app = useAppLanguage();
  const location = useLocation();
  return (
    <>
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

function phoneSpeaks(...tags: string[]) {
  vi.stubGlobal('navigator', { ...navigator, languages: tags });
}

function renderRoutes(route: string) {
  act(() =>
    root.render(
      <MemoryRouter initialEntries={[route]}>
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
