import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppLanguage, type AppLanguageValue } from '../../i18n/AppLanguage';
import { guestView } from '../../test-support/fixtures/guestStates';
import { FixedAppLanguage } from '../../test-support/FixedAppLanguage';
import type { GuestTranslations } from '../guestView';
import { initialLanguage, useGuestLanguage, type GuestLanguageControl } from './useGuestLanguage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const translations = guestView('live').translations as GuestTranslations;
const CODE = '482913';

let root: Root;
let host: HTMLElement;
const seen = {
  control: null as GuestLanguageControl | null,
  app: null as AppLanguageValue | null,
};
const calls: string[] = [];

function Probe({ setLanguage }: { setLanguage: (language: string) => Promise<void> }) {
  const app = useAppLanguage();
  const control = useGuestLanguage(
    CODE,
    translations,
    null,
    initialLanguage(CODE, translations, app.language),
    setLanguage,
  );
  useEffect(() => {
    seen.app = app;
    seen.control = control;
  });
  return null;
}

function render(appLanguage: string, setLanguage: (language: string) => Promise<void>) {
  act(() => {
    root.render(
      <FixedAppLanguage language={appLanguage}>
        <Probe setLanguage={setLanguage} />
      </FixedAppLanguage>,
    );
  });
}

beforeEach(() => {
  sessionStorage.clear();
  calls.length = 0;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('useGuestLanguage', () => {
  it('useGuestLanguage_WhenPicked_ShouldSetHubThenAppLanguage', async () => {
    const hub = vi.fn(async (language: string) => {
      calls.push(`hub:${language}:app=${seen.app?.language}`);
    });
    render('en', hub);

    await act(() => seen.control!.pick('th'));

    expect(calls).toEqual(['hub:th:app=en']);
    expect(seen.app?.language).toBe('th');
    expect(seen.control?.wanted).toBe('th');
    expect(sessionStorage.getItem(`sw-guest-language:${CODE}`)).toBe('th');
  });

  it('useGuestLanguage_WhenHubRefuses_ShouldKeepAppLanguage', async () => {
    render(
      'en',
      vi.fn(async () => {
        throw new Error('not_joined');
      }),
    );

    await act(() => expect(seen.control!.pick('th')).rejects.toThrow('not_joined'));

    expect(seen.app?.language).toBe('en');
    expect(seen.control?.wanted).toBe('en');
    expect(sessionStorage.getItem(`sw-guest-language:${CODE}`)).toBeNull();
  });

  it('useGuestLanguage_WhenStoredPickDiffersFromApp_ShouldMoveAppToThePick', () => {
    sessionStorage.setItem(`sw-guest-language:${CODE}`, 'ja');

    render(
      'th',
      vi.fn(async () => undefined),
    );

    expect(seen.app?.language).toBe('ja');
  });

  it('useGuestLanguage_WhenYuePicked_ShouldSendYueToBoth', async () => {
    const hub = vi.fn(async () => undefined);
    render('en', hub);

    await act(() => seen.control!.pick('yue'));

    expect(hub).toHaveBeenCalledWith('yue');
    expect(seen.app?.language).toBe('yue');
    expect(seen.app?.ui).toBe('zh-Hant');
  });
});

describe('initialLanguage', () => {
  it('initialLanguage_WhenAppLanguageFromPath_ShouldStartThere', () => {
    vi.stubGlobal('navigator', { ...navigator, languages: ['en-US'] });
    try {
      expect(initialLanguage(CODE, translations, 'th')).toEqual({ code: 'th', fromPhone: true });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('initialLanguage_WhenAppLanguageIsEnglishFallback_ShouldStartInEnglish', () => {
    expect(initialLanguage(CODE, translations, 'en')).toEqual({ code: 'en', fromPhone: false });
  });
});
