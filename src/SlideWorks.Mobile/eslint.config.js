const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
// The one copy of the i18n rules, shared with the web client (an ES module: Node's require() loads it).
const { i18nConfigs } = require('../SlideWorks.Client/eslint/i18n-rules.js');

// The test harness (src/test-support/) is for tests only: production code never imports it.
const testFiles = ['jest.setup.ts', '**/*.test.ts', '**/*.spec.tsx', 'src/test-support/**'];
const testSupportImports = ['**/test-support', '**/test-support/**'];

module.exports = tseslint.config(
  // fixtures/ holds code that breaks these rules on purpose (src/lint.test.ts lints it).
  { ignores: ['android', 'ios', 'dist', '.expo', 'expo-env.d.ts', 'fixtures'] },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  ...i18nConfigs(__dirname),
  {
    // The CommonJS config files Metro, Babel, Jest and ESLint load.
    files: ['*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { module: 'writable', require: 'readonly', __dirname: 'readonly' },
    },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['scripts/*.mjs'],
    languageOptions: { globals: { URL: 'readonly' } },
  },
  {
    // The UI kit takes every colour from useTheme(): no hex or rgba() literals.
    files: ['src/ui/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$/]',
          message: 'Use a useTheme() colour, not a hex literal.',
        },
        {
          selector: 'Literal[value=/^rgba?\\(/]',
          message: 'Use a useTheme() colour, not rgb()/rgba().',
        },
        {
          selector: 'TemplateElement[value.raw=/#[0-9a-fA-F]{3,8}|rgba?\\(/]',
          message: 'Use a useTheme() colour, not a hex or rgb() literal.',
        },
      ],
    },
  },
  {
    ignores: testFiles,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: testSupportImports,
              message: 'Only test files (*.test.ts, *.spec.tsx) import src/test-support/.',
            },
          ],
        },
      ],
    },
  },
);
