import path from 'node:path';
import { test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { ORDER_ID, LINE1_ID } from './fixtures/sampleData';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');

const desktopViews = [
  { name: 'pedidos', hash: '#/' },
  { name: 'pedido', hash: `#/pedidos/${ORDER_ID}` },
  { name: 'item-status', hash: `#/pedidos/${ORDER_ID}/itens/${LINE1_ID}` },
  { name: 'pipeline', hash: '#/pipeline' },
  { name: 'empresas', hash: '#/empresas' },
  { name: 'contatos', hash: '#/contatos' },
];

for (const theme of ['light', 'dark'] as const) {
  for (const { name, hash } of desktopViews) {
    test(`desktop ${theme} ${name}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`http://127.0.0.1:5199/?theme=${theme}${hash}`);
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(dir, `desktop-${theme}-${name}.png`), fullPage: true });
    });
  }

  test(`mobile ${theme} pedido`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:5199/?theme=${theme}#/pedidos/${ORDER_ID}`);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(dir, `mobile-${theme}-pedido.png`), fullPage: true });
  });

  test(`mobile ${theme} item-status`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:5199/?theme=${theme}#/pedidos/${ORDER_ID}/itens/${LINE1_ID}`);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(dir, `mobile-${theme}-item-status.png`), fullPage: true });
  });

  for (const { name, hash } of [
    { name: 'pedidos', hash: '#/' },
    { name: 'pipeline', hash: '#/pipeline' },
    { name: 'empresas', hash: '#/empresas' },
    { name: 'contatos', hash: '#/contatos' },
  ]) {
    test(`mobile ${theme} ${name}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`http://127.0.0.1:5199/?theme=${theme}${hash}`);
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(dir, `mobile-${theme}-${name}.png`), fullPage: true });
    });
  }
}