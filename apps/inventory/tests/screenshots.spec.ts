import path from 'node:path';
import { test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');

const desktopViews = [
  { name: 'estoque', hash: '#/' },
  { name: 'item', hash: '#/item/i1' },
  { name: 'alertas', hash: '#/alertas' },
  { name: 'minutas', hash: '#/minutas/d1' },
  { name: 'fornecedores', hash: '#/fornecedores' },
  { name: 'fornecedor-detail', hash: '#/fornecedores/s1' },
  { name: 'movimentar', hash: '#/movimentar' },
  { name: 'montagem', hash: '#/montagem' },
];

for (const theme of ['light', 'dark'] as const) {
  for (const { name, hash } of desktopViews) {
    test(`desktop ${theme} ${name}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`http://127.0.0.1:5199/?theme=${theme}${hash}`);
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(dir, `desktop-${theme}-${name}.png`), fullPage: true });
    });
  }

  test(`desktop ${theme} global-search`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:5199/?theme=${theme}#/`);
    await page.waitForTimeout(200);
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(300);
    await page.keyboard.type('DV');
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(dir, `desktop-${theme}-busca.png`), fullPage: true });
  });
}

const mobileViews = [
  { name: 'estoque', hash: '#/' },
  { name: 'item', hash: '#/item/i1' },
  { name: 'alertas', hash: '#/alertas' },
  { name: 'minutas', hash: '#/minutas/d1' },
  { name: 'fornecedores', hash: '#/fornecedores' },
  { name: 'fornecedor-detail', hash: '#/fornecedores/s1' },
  { name: 'movimentar', hash: '#/movimentar' },
  { name: 'montagem', hash: '#/montagem' },
];

for (const theme of ['light', 'dark'] as const) {
  for (const { name, hash } of mobileViews) {
    test(`mobile ${theme} ${name}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`http://127.0.0.1:5199/?theme=${theme}${hash}`);
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(dir, `mobile-${theme}-${name}.png`), fullPage: false });
    });
  }

  test(`mobile ${theme} busca`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:5199/?theme=${theme}#/`);
    await page.waitForTimeout(200);
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(300);
    await page.keyboard.type('DV');
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(dir, `mobile-${theme}-busca.png`), fullPage: false });
  });
}