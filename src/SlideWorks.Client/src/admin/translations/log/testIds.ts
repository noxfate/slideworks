// The translation log tab's test ids (SW-1462 C6). The acceptance page object (Pages/AdminTranslationsPage.cs) mirrors
// every one; add an id here and there together. A repeated element (a row, a link) has one id.
export const TRANSLATION_LOG_TEST_IDS = {
  switch: 'translation-log-switch',
  switchToggle: 'translation-log-switch-toggle',
  switchError: 'translation-log-switch-error',
  loading: 'translation-log-loading',
  failed: 'translation-log-failed',
  retry: 'translation-log-retry',
  empty: 'translation-log-empty',
  table: 'translation-log-table',
  row: 'translation-log-row',
  talkLink: 'translation-log-talk-link',
  clearAll: 'translation-log-clear-all',
  clearDialog: 'translation-log-clear-dialog',
  clearConfirm: 'translation-log-clear-confirm',
  clearCancel: 'translation-log-clear-cancel',
  clearError: 'translation-log-clear-error',
} as const;
