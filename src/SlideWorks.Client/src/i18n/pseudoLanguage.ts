// True where the dev-only pseudo-language (x-pseudo, D15) may run: the dev server, Vitest and component tests. A build sets
// it false (vite.config.ts), so the segment /x-pseudo/ is an unknown language in production.
declare const __PSEUDO_LANGUAGE__: boolean;
export const PSEUDO_LANGUAGE = __PSEUDO_LANGUAGE__;
