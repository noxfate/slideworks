// Screens: jest-expo with React Native Testing Library, *.spec.tsx only (pure modules are *.test.ts under Vitest).
module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/src/**/*.spec.tsx'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  // Busy CI runners blow Jest's 5 s default.
  // The preset transforms @sentry/react-native only; its @sentry/browser and @sentry/core dependencies ship ESM.
  // @formatjs, intl-messageformat and i18next ship ESM that the app's i18n (core's createI18n) loads.
  transformIgnorePatterns: [
    '/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|@sentry|@formatjs|intl-messageformat|i18next|i18next-icu|react-i18next|native-base|standard-navigation))',
    '/node_modules/react-native-reanimated/plugin/',
    '/node_modules/@react-native/babel-preset/',
  ],
  testTimeout: 15000,
  // React's act() queues its final flush with setImmediate. Faked (expo-router's renderRouter turns fake timers on), a
  // test that renders the app after another such test can wait on a tick that never comes: it went idle and timed out on
  // Node 22, CI's version (TalkLists_WhenTheNetworkIsSlow_ShouldShowThePersistedListFirst). Leave it real.
  fakeTimers: { doNotFake: ['setImmediate'] },
};
