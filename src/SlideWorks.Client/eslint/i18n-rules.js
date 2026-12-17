// The two i18n lint rules (C3, D16, D19), shared by the web client and the native app.
//
// - slideworks/t-literal: the first argument of t(...) and the text of <T> are string literals (so the extractor can
//   find them), and so is their context.
// - slideworks/no-bare-text: no English a guest can see outside t(...), on the areas whose catalogue source says
//   `lint: true`.
//
// ESM with `node:` imports only: Mobile's CommonJS eslint.config.js require()s this file, and Mobile's CI installs
// only its own workspace, so nothing from the client's dependencies may be imported here.
import fs from 'node:fs';
import path from 'node:path';

const LETTER = /\p{L}/u;
const BRAND = 'SlideWorks';
// Props whose string is read by a person (C3).
const TEXT_PROPS = new Set([
  'aria-label',
  'title',
  'placeholder',
  'alt',
  'label',
  'accessibilityLabel',
  'heading',
]);

function isStringLiteral(node) {
  return node.type === 'Literal' && typeof node.value === 'string';
}

function isPlainTemplate(node) {
  return node.type === 'TemplateLiteral' && node.expressions.length === 0;
}

function isLiteralText(node) {
  return isStringLiteral(node) || isPlainTemplate(node);
}

function propertyName(property) {
  if (property.type !== 'Property' || property.computed) return null;
  if (property.key.type === 'Identifier') return property.key.name;
  if (isStringLiteral(property.key)) return property.key.value;
  return null;
}

const tLiteral = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      noArgument: "t() has no argument. Pass the English sentence: t('Send').",
      notLiteral:
        "The argument of t is not a string literal. Write the English as a literal, one call per sentence (two literal calls in a branch): t('Send').",
      hasExpressions:
        "The argument of t has expressions. Use one literal with {placeholders}: t('Hello {name}', { name }).",
      contextNotLiteral:
        "The context is not a string literal. Write it as a literal: { context: 'poll state' }.",
      textNotLiteral:
        'The text of <T> is not a string literal. Write the English as a literal: <T text="Sent to <b>{presenter}</b> as" … />.',
      textMissing: '<T> has no text. Pass the English sentence as text="…".',
    },
  },
  create(context) {
    const checkText = (node, messageId) => {
      if (node.type === 'TemplateLiteral' && node.expressions.length > 0) {
        context.report({ node, messageId: 'hasExpressions' });
      } else if (!isLiteralText(node)) {
        context.report({ node, messageId });
      }
    };
    return {
      CallExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 't') return;
        const [first, second] = node.arguments;
        if (first === undefined) {
          context.report({ node, messageId: 'noArgument' });
          return;
        }
        if (first.type === 'SpreadElement')
          context.report({ node: first, messageId: 'notLiteral' });
        else checkText(first, 'notLiteral');
        if (second !== undefined && second.type === 'ObjectExpression') {
          for (const property of second.properties) {
            if (propertyName(property) !== 'context') continue;
            if (!isLiteralText(property.value))
              context.report({ node: property.value, messageId: 'contextNotLiteral' });
          }
        }
      },
      JSXOpeningElement(node) {
        if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'T') return;
        let hasText = false;
        for (const attribute of node.attributes) {
          if (attribute.type !== 'JSXAttribute' || attribute.name.type !== 'JSXIdentifier')
            continue;
          const name = attribute.name.name;
          if (name !== 'text' && name !== 'context') continue;
          if (name === 'text') hasText = true;
          const value = attribute.value;
          const inner =
            value && value.type === 'JSXExpressionContainer' ? value.expression : (value ?? null);
          if (inner === null || inner.type === 'JSXEmptyExpression' || !isLiteralText(inner)) {
            if (inner !== null && inner.type === 'TemplateLiteral' && inner.expressions.length > 0)
              context.report({ node: attribute, messageId: 'hasExpressions' });
            else
              context.report({
                node: attribute,
                messageId: name === 'text' ? 'textNotLiteral' : 'contextNotLiteral',
              });
          }
        }
        if (!hasText) context.report({ node, messageId: 'textMissing' });
      },
    };
  },
};

// The string literals an expression can show, looking through ?: , && , || and ?? but never into a call (a t(...) call
// is exactly where English belongs).
function shownTexts(node, out = []) {
  switch (node.type) {
    case 'Literal':
      if (typeof node.value === 'string') out.push({ node, text: node.value });
      break;
    case 'TemplateLiteral':
      for (const quasi of node.quasis)
        out.push({ node: quasi, text: quasi.value.cooked ?? quasi.value.raw });
      break;
    case 'ConditionalExpression':
      shownTexts(node.consequent, out);
      shownTexts(node.alternate, out);
      break;
    case 'BinaryExpression':
      // Only + joins text; === , !== , < and in compare it and show nothing.
      if (node.operator === '+') {
        shownTexts(node.left, out);
        shownTexts(node.right, out);
      }
      break;
    case 'LogicalExpression':
      shownTexts(node.left, out);
      shownTexts(node.right, out);
      break;
    case 'TSAsExpression':
    case 'TSNonNullExpression':
    case 'TSSatisfiesExpression':
      shownTexts(node.expression, out);
      break;
  }
  return out;
}

// Only a statically truthy aria-hidden hides text from the reader: bare, "true" or {true}. An unknown expression or a
// falsy value leaves the text visible, so it still has to go through t.
function isHiddenFromReaders(attributes) {
  const attribute = attributes.find(
    (a) =>
      a.type === 'JSXAttribute' && a.name.type === 'JSXIdentifier' && a.name.name === 'aria-hidden',
  );
  if (attribute === undefined) return false;
  const value = attribute.value;
  if (value === null) return true;
  if (isStringLiteral(value)) return value.value === 'true';
  if (value.type === 'JSXExpressionContainer') {
    const inner = value.expression;
    return inner.type === 'Literal' && inner.value === true;
  }
  return false;
}

const noBareText = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      bare: 'Bare English "{{text}}" in a migrated area. Pass it through t(\'…\') (or <T text="…" />), then run pnpm --dir src/SlideWorks.Client run i18n:extract.',
    },
  },
  create(context) {
    const inAriaHidden = (node) => {
      for (let up = node.parent; up; up = up.parent) {
        if (up.type === 'JSXElement' && isHiddenFromReaders(up.openingElement.attributes))
          return true;
      }
      return false;
    };
    const report = (node, text) => {
      if (!LETTER.test(text) || inAriaHidden(node)) return;
      context.report({ node, messageId: 'bare', data: { text: text.trim().slice(0, 40) } });
    };
    return {
      JSXText(node) {
        if (node.value.trim() === BRAND) return;
        report(node, node.value);
      },
      JSXAttribute(node) {
        if (node.name.type !== 'JSXIdentifier' || !TEXT_PROPS.has(node.name.name)) return;
        const value = node.value;
        if (value === null) return;
        if (isStringLiteral(value)) report(value, value.value);
        else if (
          value.type === 'JSXExpressionContainer' &&
          value.expression.type !== 'JSXEmptyExpression'
        )
          for (const { node: found, text } of shownTexts(value.expression)) report(found, text);
      },
      JSXExpressionContainer(node) {
        const parent = node.parent;
        if (parent.type !== 'JSXElement' && parent.type !== 'JSXFragment') return;
        if (node.expression.type === 'JSXEmptyExpression') return;
        for (const { node: found, text } of shownTexts(node.expression)) report(found, text);
      },
    };
  },
};

export const plugin = { rules: { 't-literal': tLiteral, 'no-bare-text': noBareText } };

const SOURCE_FROM_PACKAGE = '../SlideWorks.Core.Client/src/i18n/catalogue/source';
const EXCLUDED_FROM_BARE_TEXT = ['**/*.test.*', '**/*.spec.*', '**/test-support/**'];

// The ESLint flat-config blocks for one package. `packageDir` is the package's directory (where its eslint.config.js
// is); `sourceDir` is the catalogue's source folder (default: the core package's, beside it).
export function i18nConfigs(packageDir, sourceDir = path.join(packageDir, SOURCE_FROM_PACKAGE)) {
  // Source globs are from the repo root: src/<package>/…. Keep this package's, relative to its directory.
  const prefix = `src/${path.basename(packageDir)}/`;
  const globs = [];
  for (const name of fs.readdirSync(sourceDir).sort()) {
    if (!name.endsWith('.json')) continue;
    const source = JSON.parse(fs.readFileSync(path.join(sourceDir, name), 'utf8'));
    if (source.lint !== true) continue;
    for (const glob of source.globs)
      if (glob.startsWith(prefix)) globs.push(glob.slice(prefix.length));
  }
  const configs = [
    {
      files: ['**/*.{ts,tsx}'],
      plugins: { slideworks: plugin },
      rules: { 'slideworks/t-literal': 'error' },
    },
  ];
  if (globs.length > 0) {
    configs.push({
      files: globs,
      ignores: EXCLUDED_FROM_BARE_TEXT,
      plugins: { slideworks: plugin },
      rules: { 'slideworks/no-bare-text': 'error' },
    });
  }
  return configs;
}
