import path from 'node:path';
import { test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';
import { CLIENT_ID, INVOICE_ID } from './fixtures/sampleData';
import { shotsDir } from '../../../tools/shots';

const dir = shotsDir('billing');
const base = 'http://127.0.0.1:5200/';

const desktopViews = [
  { name: 'recebiveis', hash: '#/' },
  { name: 'faturas', hash: '#/faturas' },
  { name: 'fatura', hash: `#/faturas/${INVOICE_ID}` },
  { name: 'clientes', hash: '#/clientes' },
  { name: 'cliente', hash: `#/clientes/${CLIENT_ID}` },
  { name: 'pagar', hash: '#/pagar' },
  { name: 'pagamentos', hash: '#/pagamentos' },
  { name: 'importar', hash: '#/importar' },
  { name: 'ajustes', hash: '#/ajustes' },
];

for (const theme of ['light', 'dark'] as const) {
  for (const { name, hash } of desktopViews) {
    test(`desktop ${theme} ${name}`, async ({ page }) => {
      const errors = attachPageHealth(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${base}?theme=${theme}${hash}`);
      await page.waitForTimeout(700);
      await assertPageRendered(page, errors);
      await page.screenshot({ path: path.join(dir, `desktop-${theme}-${name}.png`), fullPage: true });
    });
  }

  test(`desktop ${theme} busca`, async ({ page }) => {
    const errors = attachPageHealth(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${base}?theme=${theme}#/`);
    await page.waitForTimeout(300);
    await page.keyboard.press('Control+k');
    await page.getByRole('dialog', { name: 'Buscar' }).waitFor();
    const search = page.getByPlaceholder('Faturas, clientes, números de pedido…');
    await search.fill('NF-26-0001');
    await page.waitForSelector('text=NF-26-0001', { timeout: 5000 });
    await page.waitForTimeout(300);
    await assertPageRendered(page, errors);
    await page.screenshot({ path: path.join(dir, `desktop-${theme}-busca.png`), fullPage: true });
  });

  for (const { name, hash } of [
    { name: 'recebiveis', hash: '#/' },
    { name: 'faturas', hash: '#/faturas' },
    { name: 'fatura', hash: `#/faturas/${INVOICE_ID}` },
    { name: 'pagar', hash: '#/pagar' },
  ]) {
    test(`mobile ${theme} ${name}`, async ({ page }) => {
      const errors = attachPageHealth(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${base}?theme=${theme}${hash}`);
      await page.waitForTimeout(700);
      await assertPageRendered(page, errors);
      await assertNoHorizontalOverflow(page);
      await page.screenshot({ path: path.join(dir, `mobile-${theme}-${name}.png`), fullPage: true });
    });
  }
}