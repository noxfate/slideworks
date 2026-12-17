import { languageFiles, sourceFiles } from './files';

// Language code -> English sentence (plus _context) -> text. English is the identity over every source key's text.
export type Catalogue = Record<string, Record<string, string>>;

// The resources for i18next: `en` maps each source key to itself, each of the 14 language files is used as written
// (`{}` shows English), and `yue` reads `zh-Hant` (D13). No fetch, no glob: the files come in through files.ts.
export function buildResources(
  sources: readonly { keys: Record<string, string> }[],
  files: Record<string, Record<string, string>>,
): Catalogue {
  const english: Record<string, string> = {};
  // A context key ('Open_poll state') adds only its base ('Open'): the extractor refuses '_' in English, so the first '_'
  // is the context's, and `en` holds base keys only.
  for (const source of sources) {
    for (const key of Object.keys(source.keys)) {
      const base = key.split('_')[0];
      english[base] = base;
    }
  }
  const resources: Catalogue = { en: english };
  for (const [language, entries] of Object.entries(files)) resources[language] = { ...entries };
  resources.yue = resources['zh-Hant'] ?? {};
  return resources;
}

export const theCatalogue: Catalogue = buildResources(sourceFiles, languageFiles);
