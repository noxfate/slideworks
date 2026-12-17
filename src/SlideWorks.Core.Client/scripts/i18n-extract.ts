// The i18n extractor (C3): finds every t('English'), t('English', { context }) and <T text="English"> under each area's
// globs and keeps catalogue/source/<area>.json and the 14 language files in step with the code. Run it with
// `pnpm --dir src/SlideWorks.Client run i18n:extract`.
//
// Exports for the catalogue check (src/SlideWorks.Client/src/i18n/catalogue.check.test.ts): `extract(repoRoot)` (every
// file the extractor would write, path -> contents, without writing), `loadCatalogue(repoRoot)` (the parsed source and
// language files) and `catalogueKey(text, context)`.
//
// Node runs this file with its types stripped: imports end in .ts and there are no enums.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

export const CATALOGUE_DIR = 'src/SlideWorks.Core.Client/src/i18n/catalogue';
export const COMMON_AREA = 'common';
export const LANGUAGE_FILES = [
  'de', 'es', 'fr', 'id', 'it', 'ja', 'ko', 'ms', 'nl', 'pt', 'th', 'vi', 'zh-Hans', 'zh-Hant',
]; // prettier-ignore

export type SourceFile = { lint: boolean; globs: string[]; keys: Record<string, string> };
export type Catalogue = {
  sources: Record<string, SourceFile>;
  languages: Record<string, Record<string, string>>;
};

// The key i18next looks up: the English, plus _context when there is one (contextSeparator '_').
export function catalogueKey(text: string, context: string | null): string {
  return context === null ? text : `${text}_${context}`;
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

export function loadCatalogue(repoRoot: string): Catalogue {
  const dir = path.join(repoRoot, CATALOGUE_DIR);
  const sources: Record<string, SourceFile> = {};
  for (const name of fs.readdirSync(path.join(dir, 'source')).sort()) {
    sources[name.replace(/\.json$/, '')] = readJson(path.join(dir, 'source', name));
  }
  const languages: Record<string, Record<string, string>> = {};
  for (const language of LANGUAGE_FILES)
    languages[language] = readJson(path.join(dir, `${language}.json`));
  return { sources, languages };
}

// Sorted keys, 2-space JSON, a trailing newline, and the globs array inline when it fits in 100 columns, as Prettier
// prints it, so `prettier --check` stays green on files this script wrote.
function sortedObject<T>(entries: Record<string, T>): Record<string, T> {
  return Object.fromEntries(
    Object.entries(entries).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}

function serializeSource(source: SourceFile): string {
  const globs = source.globs.map((glob) => JSON.stringify(glob));
  const inline = `  "globs": [${globs.join(', ')}],`;
  const globsText =
    globs.length === 0
      ? '  "globs": [],'
      : inline.length <= 100
        ? inline
        : `  "globs": [\n${globs.map((glob) => `    ${glob}`).join(',\n')}\n  ],`;
  const keys = JSON.stringify(sortedObject(source.keys), null, 2).replace(/\n/g, '\n  ');
  return `{\n  "lint": ${source.lint},\n${globsText}\n  "keys": ${keys}\n}\n`;
}

function serializeLanguage(entries: Record<string, string>): string {
  return `${JSON.stringify(sortedObject(entries), null, 2)}\n`;
}

const EXCLUDED = /\.(test|spec)\.[^/]+$|(^|\/)test-support\//;

export function filesOfArea(repoRoot: string, globs: readonly string[]): string[] {
  const files = new Set<string>();
  for (const glob of globs) {
    for (const file of fs.globSync(glob, { cwd: repoRoot })) {
      const normal = file.split(path.sep).join('/');
      if (!EXCLUDED.test(normal)) files.add(normal);
    }
  }
  return [...files].sort();
}

export type Found = { key: string; file: string; line: number };
export class ExtractError extends Error {}

function literalText(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return null;
}

// The string a JSX attribute holds when it is a literal: text="…" or text={'…'}.
function attributeLiteral(attribute: ts.JsxAttribute): string | null {
  const initializer = attribute.initializer;
  if (!initializer) return null;
  if (ts.isStringLiteral(initializer)) return initializer.text;
  if (ts.isJsxExpression(initializer) && initializer.expression)
    return literalText(initializer.expression);
  return null;
}

export function findKeys(file: string, source: string): Found[] {
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.ES2022, true, kind);
  const found: Found[] = [];
  const where = (node: ts.Node) => tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1;
  const fail = (node: ts.Node, problem: string, fix: string): never => {
    throw new ExtractError(`${file}:${where(node)}: ${problem}. ${fix}`);
  };
  const add = (node: ts.Node, text: string, context: string | null) => {
    if (context === null && text.includes('_')) {
      fail(
        node,
        `"${text}" has an underscore and no context`,
        "Underscore is i18next's context separator: reword the English, or pass a context.",
      );
    }
    found.push({ key: catalogueKey(text, context), file, line: where(node) });
  };

  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 't'
    ) {
      const [first, second] = node.arguments;
      if (first === undefined)
        fail(node, 't() has no argument', "Pass the English sentence: t('Send').");
      else {
        if (ts.isTemplateExpression(first))
          fail(
            first,
            'the argument of t has expressions',
            "Use one literal with {placeholders}: t('Hello {name}', { name }).",
          );
        const text = literalText(first);
        if (text === null)
          fail(
            first,
            "the argument of t isn't a string literal",
            'Write the English as a literal, one call per sentence (two literal calls in a branch).',
          );
        let context: string | null = null;
        if (second !== undefined && ts.isObjectLiteralExpression(second)) {
          for (const property of second.properties) {
            if (ts.isShorthandPropertyAssignment(property) && property.name.text === 'context') {
              fail(
                property,
                "context isn't a string literal",
                "Write the context as a literal: { context: 'poll state' }.",
              );
            }
            if (
              ts.isPropertyAssignment(property) &&
              ts.isIdentifier(property.name) &&
              property.name.text === 'context'
            ) {
              context = literalText(property.initializer);
              if (context === null)
                fail(
                  property,
                  "context isn't a string literal",
                  "Write the context as a literal: { context: 'poll state' }.",
                );
            }
          }
        }
        add(first, text as string, context);
      }
    }
    if (
      (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
      ts.isIdentifier(node.tagName) &&
      node.tagName.text === 'T'
    ) {
      let text: string | null = null;
      let context: string | null = null;
      for (const attribute of node.attributes.properties) {
        if (!ts.isJsxAttribute(attribute) || !ts.isIdentifier(attribute.name)) continue;
        if (attribute.name.text === 'text') {
          text = attributeLiteral(attribute);
          if (text === null)
            fail(
              attribute,
              "the text of <T> isn't a string literal",
              'Write the English as a literal: <T text="Sent to <b>{presenter}</b> as" … />.',
            );
        }
        if (attribute.name.text === 'context') {
          context = attributeLiteral(attribute);
          if (context === null)
            fail(
              attribute,
              "the context of <T> isn't a string literal",
              'Write the context as a literal.',
            );
        }
      }
      if (text === null) fail(node, '<T> has no text', 'Pass the English sentence as text="…".');
      else add(node, text, context);
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

// Every file the extractor would write, path (from the repo root) -> contents.
export function extract(repoRoot: string): Map<string, string> {
  const { sources, languages } = loadCatalogue(repoRoot);
  const common = new Set(Object.keys(sources[COMMON_AREA]?.keys ?? {}));
  const written = new Map<string, string>();
  const allKeys = new Set(common);
  const cache = new Map<string, Found[]>();
  for (const [area, source] of Object.entries(sources)) {
    if (area === COMMON_AREA) {
      written.set(`${CATALOGUE_DIR}/source/${area}.json`, serializeSource(source));
      continue;
    }
    const keys: Record<string, string> = {};
    for (const file of filesOfArea(repoRoot, source.globs)) {
      let found = cache.get(file);
      if (found === undefined) {
        found = findKeys(file, fs.readFileSync(path.join(repoRoot, file), 'utf8'));
        cache.set(file, found);
      }
      for (const { key } of found) if (!common.has(key)) keys[key] = source.keys[key] ?? '';
    }
    for (const key of Object.keys(keys)) allKeys.add(key);
    written.set(`${CATALOGUE_DIR}/source/${area}.json`, serializeSource({ ...source, keys }));
  }
  for (const [language, entries] of Object.entries(languages)) {
    const kept = Object.fromEntries(Object.entries(entries).filter(([key]) => allKeys.has(key)));
    written.set(`${CATALOGUE_DIR}/${language}.json`, serializeLanguage(kept));
  }
  return written;
}

export function write(repoRoot: string, files: Map<string, string>): string[] {
  const changed: string[] = [];
  for (const [file, contents] of files) {
    const target = path.join(repoRoot, file);
    if (fs.readFileSync(target, 'utf8') === contents) continue;
    fs.writeFileSync(target, contents);
    changed.push(file);
  }
  return changed;
}

if (import.meta.main) {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
  try {
    const changed = write(repoRoot, extract(repoRoot));
    console.log(
      changed.length === 0
        ? 'i18n catalogue is up to date.'
        : `i18n catalogue updated:\n${changed.map((f) => `  ${f}`).join('\n')}`,
    );
  } catch (error) {
    if (!(error instanceof ExtractError)) throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
}
