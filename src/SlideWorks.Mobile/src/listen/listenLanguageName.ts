import { languageName } from '@slideworks/core/i18n';

// The language's name in the Listen sheets (C12), in its own language (ไทย, 繁體中文, 粵語): never translated.
export function listenLanguageName(code: string): string {
  return languageName(code, code);
}
