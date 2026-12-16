// The limits the page form enforces before the server does (contract C2).
export const TEXT_LIMIT = 50_000;
export const PURPOSE_LIMIT = 160;
export const NAME_LIMIT = 80;
export const SHORT_NAME_LIMIT = 40;

// The short name a new page's name suggests: lowercase letters, digits and hyphens, cut to 40.
export function suggestShortName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, SHORT_NAME_LIMIT)
    .replace(/-+$/, '');
}
