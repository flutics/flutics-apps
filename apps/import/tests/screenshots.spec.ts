import path from 'node:path';
import { test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';
import { shotsDir } from '../../../tools/shots';

const dir = shotsDir('import');
const base = 'http://127.0.0.1:5204/';

const STATES = ['populated', 'empty', 'loading', 'error'] as const;

function pageUrl(state: (typeof STATES)[number], theme: string) {
  const params = new URLSearchParams({ theme, prefill: '1' });
  if (state === 'empty') {
    params.set('state', 'empty');
  } else if (state !== 'populated') {
    params.set('state', state);
  } else {
    params.set('analyze', '1');
  }
  return `${base}?${params}`;
}

for (const theme of ['light', 'dark'] as const) {
  for (const state of STATES) {
    test(`desktop ${theme} ${state}`, async ({ page }) => {
      const errors = attachPageHealth(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(pageUrl(state, theme));
      if (state === 'populated') {
        await page.getByRole('button', { name: 'Analisar arquivos' }).click();
        await page.getByText('2 · Análise', { exact: false }).first().waitFor({ timeout: 15_000 });
        await page.waitForTimeout(400);
      } else {
        await page.waitForTimeout(700);
      }
      await assertPageRendered(page, errors);
      await page.screenshot({ path: path.join(dir, state, `desktop-${theme}.png`), fullPage: true });
    });

    test(`mobile ${theme} ${state}`, async ({ page }) => {
      const errors = attachPageHealth(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(pageUrl(state, theme));
      if (state === 'populated') {
        await page.getByRole('button', { name: 'Analisar arquivos' }).click();
        await page.getByText('2 · Análise', { exact: false }).first().waitFor({ timeout: 15_000 });
        await page.waitForTimeout(400);
      } else {
        await page.waitForTimeout(700);
      }
      await assertPageRendered(page, errors);
      await assertNoHorizontalOverflow(page);
      await page.screenshot({ path: path.join(dir, state, `mobile-${theme}.png`), fullPage: true });
    });
  }

  test(`desktop ${theme} resultado`, async ({ page }) => {
    const errors = attachPageHealth(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${base}?theme=${theme}&prefill=1&analyze=1&result=1`);
    await page.getByText('3 · Importação', { exact: false }).first().waitFor({ timeout: 15_000 });
    await page.getByText('Criados', { exact: true }).first().waitFor();
    await page.waitForTimeout(400);
    await assertPageRendered(page, errors);
    await page.screenshot({ path: path.join(dir, `desktop-${theme}-resultado.png`), fullPage: true });
  });

  test(`mobile ${theme} resultado`, async ({ page }) => {
    const errors = attachPageHealth(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}?theme=${theme}&prefill=1&analyze=1&result=1`);
    await page.getByText('3 · Importação', { exact: false }).first().waitFor({ timeout: 15_000 });
    await page.getByText('Criados', { exact: true }).first().waitFor();
    await page.waitForTimeout(400);
    await assertPageRendered(page, errors);
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(dir, `mobile-${theme}-resultado.png`), fullPage: true });
  });
}