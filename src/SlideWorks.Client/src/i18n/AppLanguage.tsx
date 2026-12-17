import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  languageFromSegment,
  languageSegment,
  pickPhoneLanguage,
  uiLanguageOf,
  type UiLanguage,
} from '@slideworks/core/i18n/i18n';
import { I18nProvider } from './I18nProvider';
import { PSEUDO_LANGUAGE } from './pseudoLanguage';

const PSEUDO = 'x-pseudo';

export type AppLanguageValue = {
  // The guest's catalogue code (yue kept): what the API calls, captions and questions use.
  language: string;
  // The language the app's own text is in (yue reads zh-Hant, D13).
  ui: UiLanguage;
  setLanguage: (code: string) => void;
};

export class NoAppLanguageProviderError extends Error {
  constructor() {
    super('setLanguage needs an AppLanguageProvider above it');
    this.name = 'NoAppLanguageProviderError';
  }
}

const NO_PROVIDER: AppLanguageValue = {
  language: 'en',
  ui: 'en',
  setLanguage: () => {
    throw new NoAppLanguageProviderError();
  },
};

const AppLanguageContext = createContext<AppLanguageValue>(NO_PROVIDER);

// A provider nested in another (CT mounts every spec in one, and AppRoutes then adds the real one) owns <html lang>: the
// outer one sees the claim and leaves it alone.
const LangClaim = createContext<(() => () => void) | null>(null);

export function useAppLanguage(): AppLanguageValue {
  return useContext(AppLanguageContext);
}

type Start = { language: string; pseudo: boolean };

// The path's language wins (C10); with none, the phone's first catalogue language, else English (D10). Neither a query
// parameter nor storage is read.
function startFor(segment: string | undefined): Start {
  if (PSEUDO_LANGUAGE && segment === PSEUDO) return { language: 'en', pseudo: true };
  const fromPath = segment === undefined ? null : languageFromSegment(segment);
  return { language: fromPath ?? pickPhoneLanguage(navigator.languages), pseudo: false };
}

// The language of the page below it. On a guest route (/{code}, /j/{code}, /join, each with an optional language segment)
// a switch also rewrites the segment in place; anywhere else it only changes the state (Vitest and CT mount outside routes).
export function AppLanguageProvider({
  segment,
  children,
}: {
  segment?: string;
  children: ReactNode;
}) {
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const path = segment ?? params.lang;
  const [seenPath, setSeenPath] = useState(path);
  const [start, setStart] = useState(() => startFor(path));
  if (seenPath !== path) {
    setSeenPath(path);
    setStart(startFor(path));
  }

  const onGuestRoute =
    params.code !== undefined || withoutLanguage(location.pathname, params.lang) === '/join';

  const claimOuter = useContext(LangClaim);
  const claimed = useRef(false);
  const claim = useCallback(() => {
    claimed.current = true;
    return () => {
      claimed.current = false;
    };
  }, []);
  const setLanguage = useCallback(
    (code: string) => {
      const pseudo = PSEUDO_LANGUAGE && code === PSEUDO;
      const language = pseudo ? 'en' : code;
      setStart({ language, pseudo });
      // Before the address changes (C4): whatever the new page reads from <html lang> already says the new language.
      if (!claimed.current) document.documentElement.lang = language;
      if (!onGuestRoute) return;
      const rest = withoutLanguage(location.pathname, params.lang);
      navigate(
        {
          pathname: `${languageSegment(code)}${rest}`,
          search: location.search,
          hash: location.hash,
        },
        { replace: true, state: location.state },
      );
    },
    [onGuestRoute, location, params.lang, navigate, claimed],
  );

  const ui = uiLanguageOf(start.language);
  useLayoutEffect(() => claimOuter?.(), [claimOuter]);
  useLayoutEffect(() => {
    if (!claimed.current) document.documentElement.lang = start.language;
  }, [start.language]);

  const value = useMemo(
    () => ({ language: start.language, ui, setLanguage }),
    [start.language, ui, setLanguage],
  );
  return (
    <AppLanguageContext.Provider value={value}>
      <LangClaim.Provider value={claim}>
        {start.pseudo ? (
          <I18nProvider pseudo>{children}</I18nProvider>
        ) : (
          <I18nProvider ui={ui}>{children}</I18nProvider>
        )}
      </LangClaim.Provider>
    </AppLanguageContext.Provider>
  );
}

function withoutLanguage(pathname: string, lang: string | undefined): string {
  if (lang === undefined) return pathname;
  return pathname.replace(/^\/[^/]+/, '') || '/';
}

// The route element the guest routes share (C10): the app language, read from the path.
export function AppLanguageLayout() {
  return (
    <AppLanguageProvider>
      <Outlet />
    </AppLanguageProvider>
  );
}
