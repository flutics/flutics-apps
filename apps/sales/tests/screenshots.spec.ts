import path from 'node:path';
import { test } from '@playwright/test';
import { ACCOUNT_ID, CONTACT_ID, LINE1_ID, ORDER_ID } from './fixtures/sampleData';
import { shotsDir } from '../../../tools/shots';

const dir = shotsDir('sales');
const prodDir = shotsDir('production');

const desktopViews = [
  { name: 'pedidos', hash: '#/' },
  { name: 'pedido', hash: `#/pedidos/${ORDER_ID}` },
  { name: 'item-status', hash: `#/pedidos/${ORDER_ID}/itens/${LINE1_ID}` },
  { name: 'leads', hash: '#/leads' },
  { name: 'acompanhamento', hash: '#/acompanhamento' },
  { name: 'acompanhamento-pedido', hash: '#/acompanhamento/o1' },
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
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`http://127.0.0.1:5199/?theme=${theme}${hash}`);
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(dir, `desktop-${theme}-${name}.png`), fullPage: true });
    });
  }

  test(`desktop ${theme} busca`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:5199/?theme=${theme}#/`);
    await page.waitForTimeout(300);
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(300);
    await page.keyboard.type('PV');
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(dir, `desktop-${theme}-busca.png`), fullPage: true });
  });

  test(`mobile ${theme} pedido`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:5199/?theme=${theme}#/pedidos/${ORDER_ID}`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(dir, `mobile-${theme}-pedido.png`), fullPage: true });
  });

  test(`mobile ${theme} item-status`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:5199/?theme=${theme}#/pedidos/${ORDER_ID}/itens/${LINE1_ID}`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(dir, `mobile-${theme}-item-status.png`), fullPage: true });
  });

  test(`mobile ${theme} contato`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:5199/?theme=${theme}#/contatos/${CONTACT_ID}`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(dir, `mobile-${theme}-contato.png`), fullPage: true });
  });

  test(`mobile ${theme} pipeline`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:5199/?theme=${theme}#/pipeline`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(dir, `mobile-${theme}-pipeline.png`), fullPage: true });
  });

  test(`mobile ${theme} busca`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:5199/?theme=${theme}#/`);
    await page.waitForTimeout(300);
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(300);
    await page.keyboard.type('Hotel');
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(dir, `mobile-${theme}-busca.png`), fullPage: true });
  });

  for (const { name, hash } of [
    { name: 'pedidos', hash: '#/' },
    { name: 'acompanhamento', hash: '#/acompanhamento' },
    { name: 'acompanhamento-pedido', hash: '#/acompanhamento/o1' },
    { name: 'relatorios', hash: '#/relatorios' },
    { name: 'empresas', hash: '#/empresas' },
    { name: 'contatos', hash: '#/contatos' },
  ]) {
    test(`mobile ${theme} ${name}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`http://127.0.0.1:5199/?theme=${theme}${hash}`);
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(dir, `mobile-${theme}-${name}.png`), fullPage: true });
    });
  }
}

// Production module (demo data): w101 is in production, w104 is done.
for (const theme of ['light', 'dark'] as const) {
  for (const [device, size] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]] as const) {
    for (const { name, hash } of [
      { name: 'ordens', hash: '#/producao' },
      { name: 'ordem', hash: '#/producao/ordens/w101' },
      { name: 'ordem-concluida', hash: '#/producao/ordens/w104' },
      { name: 'capacidade', hash: '#/producao/capacidade' },
      { name: 'acompanhamento-pedido', hash: '#/acompanhamento/o1' },
    ]) {
      test(`production ${device} ${theme} ${name}`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.goto(`http://127.0.0.1:5199/?theme=${theme}${hash}`);
        await page.waitForTimeout(700);
        await page.screenshot({ path: path.join(prodDir, `${device}-${theme}-${name}.png`), fullPage: true });
      });
    }
  }
}
