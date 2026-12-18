import path from 'node:path';
import { test, type Page } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';
import { ACCOUNT_ID, CONTACT_ID, LINE1_ID, ORDER_ID } from './fixtures/sampleData';
import { shotsDir } from '../../../tools/shots';

const dir = shotsDir('sales');
const base = 'http://127.0.0.1:5202/';

async function shot(page: Page, file: string, width: number, height: number, url: string) {
  const errors = attachPageHealth(page);
  await page.setViewportSize({ width, height });
  await page.goto(url);
  await page.waitForTimeout(700);
  await assertPageRendered(page, errors);
  if (width <= 390) await assertNoHorizontalOverflow(page);
  await page.screenshot({ path: file, fullPage: width >= 768 });
}

const desktopViews = [
  { name: 'pedidos', hash: '#/' },
  { name: 'pedido', hash: `#/pedidos/${ORDER_ID}` },
  { name: 'item-status', hash: `#/pedidos/${ORDER_ID}/itens/${LINE1_ID}` },
  { name: 'leads', hash: '#/leads' },
  { name: 'acompanhamento', hash: '#/acompanhamento' },
  { name: 'acompanhamento-pedido', hash: '#/acompanhamento/oa' },
  { name: 'pipeline', hash: '#/pipeline' },
  { name: 'relatorios', hash: '#/relatorios' },
  { name: 'empresas', hash: '#/empresas' },
  { name: 'empresa', hash: `#/empresas/${ACCOUNT_ID}` },
  { name: 'contatos', hash: '#/contatos' },
  { name: 'contato', hash: `#/contatos/${CONTACT_ID}` },
];

for (const theme of ['light', 'dark'] as const) {
  for (const { name, hash } of desktopViews) {
    test(`desktop ${theme} ${name}`, async ({ page }) => {
      await shot(page, path.join(dir, `desktop-${theme}-${name}.png`), 1440, 900, `${base}?theme=${theme}${hash}`);
    });
  }

  test(`desktop ${theme} busca`, async ({ page }) => {
    const errors = attachPageHealth(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${base}?theme=${theme}#/`);
    await page.waitForTimeout(300);
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(300);
    await page.keyboard.type('PV');
    await page.waitForTimeout(500);
    await assertPageRendered(page, errors);
    await page.screenshot({ path: path.join(dir, `desktop-${theme}-busca.png`), fullPage: true });
  });

  test(`mobile ${theme} pedido`, async ({ page }) => {
    await shot(page, path.join(dir, `mobile-${theme}-pedido.png`), 390, 844, `${base}?theme=${theme}#/pedidos/${ORDER_ID}`);
  });

  test(`mobile ${theme} item-status`, async ({ page }) => {
    await shot(page, path.join(dir, `mobile-${theme}-item-status.png`), 390, 844, `${base}?theme=${theme}#/pedidos/${ORDER_ID}/itens/${LINE1_ID}`);
  });

  test(`mobile ${theme} contato`, async ({ page }) => {
    await shot(page, path.join(dir, `mobile-${theme}-contato.png`), 390, 844, `${base}?theme=${theme}#/contatos/${CONTACT_ID}`);
  });

  test(`mobile ${theme} pipeline`, async ({ page }) => {
    await shot(page, path.join(dir, `mobile-${theme}-pipeline.png`), 390, 844, `${base}?theme=${theme}#/pipeline`);
  });

  test(`mobile ${theme} busca`, async ({ page }) => {
    const errors = attachPageHealth(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}?theme=${theme}#/`);
    await page.waitForTimeout(300);
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(300);
    await page.keyboard.type('Hotel');
    await page.waitForTimeout(500);
    await assertPageRendered(page, errors);
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(dir, `mobile-${theme}-busca.png`) });
  });

  for (const { name, hash } of [
    { name: 'pedidos', hash: '#/' },
    { name: 'acompanhamento', hash: '#/acompanhamento' },
    { name: 'acompanhamento-pedido', hash: '#/acompanhamento/oa' },
    { name: 'relatorios', hash: '#/relatorios' },
    { name: 'empresas', hash: '#/empresas' },
    { name: 'contatos', hash: '#/contatos' },
  ]) {
    test(`mobile ${theme} ${name}`, async ({ page }) => {
      await shot(page, path.join(dir, `mobile-${theme}-${name}.png`), 390, 844, `${base}?theme=${theme}${hash}`);
    });
  }
}
