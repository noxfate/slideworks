import { test, expect } from '@playwright/experimental-ct-react';
import type { stubApi } from '../test-support/stubApi';
import { AppLanguageProbe } from '../test-support/AppLanguageProbe';

const bodyFont = (page: Parameters<typeof stubApi>[0]) =>
  page.evaluate(() => getComputedStyle(document.body).fontFamily.replaceAll('"', "'"));

test('FontStack_WhenZhHant_ShouldPutNotoTcBeforeJp', async ({ mount, page }) => {
  await mount(<AppLanguageProbe />, { hooksConfig: { lang: 'zh-Hant' } });
  const font = await bodyFont(page);
  expect(font.indexOf('Noto Sans TC')).toBeGreaterThan(-1);
  expect(font.indexOf('Noto Sans TC')).toBeLessThan(font.indexOf('Noto Sans JP'));
});

test('FontStack_WhenJa_ShouldPutJpFirst', async ({ mount, page }) => {
  await mount(<AppLanguageProbe />, { hooksConfig: { lang: 'ja' } });
  const font = await bodyFont(page);
  expect(font.indexOf('Noto Sans JP')).toBeLessThan(font.indexOf('Noto Sans TC'));
});

test('FontStack_WhenEn_ShouldPutInterFirst', async ({ mount, page }) => {
  await mount(<AppLanguageProbe />);
  expect(await bodyFont(page)).toMatch(/^Inter, /);
});

test('HooksConfig_WhenLangJa_ShouldReachUseAppLanguage', async ({ mount, page }) => {
  await mount(<AppLanguageProbe />, { hooksConfig: { lang: 'ja' } });
  await expect(page.getByTestId('app-language')).toHaveText('ja|ja');
  await expect(page.getByTestId('i18n-instance')).toHaveText('ja');
});

test('HooksConfig_WhenLangXPseudo_ShouldRunPseudo', async ({ mount, page }) => {
  await mount(<AppLanguageProbe />, { hooksConfig: { lang: 'x-pseudo' } });
  await expect(page.getByTestId('app-language')).toHaveText('en|en');
  await expect(page.getByTestId('i18n-instance')).toHaveText('x-pseudo');
});
