import { readFileSync } from 'node:fs';
import { CATALOGUE_LANGUAGES } from '@slideworks/core/i18n';
import { describe, expect, it } from 'vitest';

type Data = { host: string; pathPrefix?: string; pathAdvancedPattern?: string };
type Filter = { data: Data[] };

const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')) as {
  expo: { android: { intentFilters: Filter[] } };
};
const data = app.expo.android.intentFilters.flatMap((filter) => filter.data);
const lower = CATALOGUE_LANGUAGES.map((code) => code.toLowerCase());

function prefixesOn(host: string): string[] {
  return data
    .filter((entry) => entry.host === host && entry.pathPrefix?.endsWith('/j/'))
    .map((entry) => entry.pathPrefix as string)
    .filter((prefix) => prefix !== '/j/')
    .map((prefix) => prefix.slice(1, -3));
}

describe('app links', () => {
  it('appJson_WhenRead_ShouldClaimPrefixedJoinPathsForEveryCatalogueLanguage', () => {
    expect(prefixesOn('prod.slideworks.app')).toEqual(lower);
    expect(prefixesOn('slideworks.live')).toEqual(lower);
    const bare = data
      .filter((entry) => entry.host === 'slideworks.live' && entry.pathAdvancedPattern)
      .map((entry) => entry.pathAdvancedPattern as string)
      .filter((pattern) => pattern !== '/[0-9]{6}');
    expect(bare).toEqual(lower.map((code) => `/${code}/[0-9]{6}`));
  });

  it('appJson_WhenRead_ShouldStillClaimTheUnprefixedJoinPaths', () => {
    const has = (host: string, key: keyof Data, value: string) =>
      data.some((entry) => entry.host === host && entry[key] === value);
    expect(has('prod.slideworks.app', 'pathPrefix', '/j/')).toBe(true);
    expect(has('slideworks.live', 'pathPrefix', '/j/')).toBe(true);
    expect(has('slideworks.live', 'pathAdvancedPattern', '/[0-9]{6}')).toBe(true);
  });

  it('appJson_WhenRead_ShouldNotUseAWildcardLanguageSegment', () => {
    for (const entry of data) {
      expect(`${entry.pathPrefix ?? ''}${entry.pathAdvancedPattern ?? ''}`).not.toMatch(/\/[*(.]/);
    }
  });
});
