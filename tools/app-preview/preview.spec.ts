import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const app = process.env.APP ?? 'marketing';
const primary = process.env.PRIMARY ?? '#2563eb';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../apps', app, 'docs/screenshots/mock-ui');
const base = 'http://127.0.0.1:5210/';

async function open(page: Page, width: number, height: number, theme: string, tab: string) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width, height });
  await page.goto(`${base}?theme=${theme}&primary=${encodeURIComponent(primary)}#${tab}`);
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForTimeout(250);
  return errors;
}
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('every tab renders on desktop and phone, light and dark', async ({ page }) => {
  await open(page, 1440, 900, 'light', '/overview');
  const tabs = await page.locator('nav[aria-label="Seções"] a').evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).hash.slice(1)));
  expect(tabs.length).toBeGreaterThanOrEqual(4);
  for (const [device, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]] as const) {
    for (const theme of ['light', 'dark']) {
      for (const tab of tabs) {
        const errors = await open(page, w, h, theme, tab);
        expect(await noSideScroll(page), `${device} ${theme} ${tab} scrolls sideways`).toBe(true);
        await page.screenshot({ path: path.join(dir, `${device}-${theme}-${tab.slice(1)}.png`), fullPage: device === 'desktop' });
        expect(errors, `${device} ${theme} ${tab}`).toEqual([]);
      }
    }
  }
});

test('board: create, move and open a card; list view; personalize persists', async ({ page }) => {
  await open(page, 1440, 900, 'light', '/overview');
  const board = await page.locator('nav[aria-label="Seções"] a').nth(1).getAttribute('href');
  await page.goto(`${base}?primary=${encodeURIComponent(primary)}${board}`);
  await page.getByRole('button', { name: /Nov[oa]/ }).click();
  await page.getByLabel('Título').fill('Item de teste');
  await page.getByRole('button', { name: 'Criar' }).click();
  const card = page.getByRole('article', { name: /^Item de teste/ });
  await expect(card).toBeVisible();
  await page.getByRole('button', { name: 'Mover Item de teste' }).click();
  await page.getByRole('menuitem').last().click();
  await card.click();
  await expect(page.getByText('Histórico')).toBeVisible();
  await page.screenshot({ path: path.join(dir, 'desktop-light-detail.png') });
  await page.keyboard.press('Escape');
  await page.getByText('Lista', { exact: true }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await page.screenshot({ path: path.join(dir, 'desktop-light-list.png') });
  await page.goto(`${base}?primary=${encodeURIComponent(primary)}#/customize`);
  await page.getByRole('button', { name: 'Adicionar etapa' }).click();
  await page.reload();
  await expect(page.getByLabel(/^Nome da etapa/).last()).toHaveValue('Nova etapa');
});

test('production: a company defines its own stations', async ({ page }) => {
  test.skip(app !== 'production', 'production only');
  await open(page, 1440, 900, 'light', '/customize');
  await page.getByLabel('Nome da nova estação').fill('Usinagem CNC');
  await page.getByRole('button', { name: 'Adicionar estação' }).click();
  await page.getByRole('button', { name: 'Remover Embalagem' }).click();
  await page.getByRole('button', { name: 'Remover', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remover Corte a laser' })).toBeDisabled();
  await page.screenshot({ path: path.join(dir, 'desktop-light-stations.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await noSideScroll(page)).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(dir, 'mobile-light-stations.png') });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}?primary=${encodeURIComponent(primary)}#/overview`);
  await page.reload();
  const floor = page.getByRole('list', { name: 'Estações da fábrica' });
  await expect(floor.getByText('Usinagem CNC')).toBeVisible();
  await expect(floor.getByText('Embalagem')).toHaveCount(0);
  await page.screenshot({ path: path.join(dir, 'desktop-light-floor-custom.png') });
});

test('shipping: a driver reports a delivery in one tap each', async ({ page }) => {
  test.skip(app !== 'shipping', 'shipping only');
  const errors = await open(page, 390, 844, 'light', '/deliveries');
  const stop = page.getByRole('listitem', { name: /Loja Farol/ });
  await stop.getByRole('button', { name: /Saí para entrega/ }).click();
  await stop.getByRole('button', { name: /Confirmar entrega/ }).click();
  await expect(stop.getByText(/Entregue ao destinatário/)).toBeVisible();
  await expect(stop.getByRole('button')).toHaveCount(0);
  await page.getByRole('listitem', { name: /Marcenaria Pinho/ }).getByRole('combobox').click();
  await page.getByTitle('Destinatário ausente').click();
  await expect(page.getByRole('listitem', { name: /Marcenaria Pinho/ }).getByText(/Destinatário ausente/)).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
  await page.screenshot({ path: path.join(dir, 'mobile-light-delivery-flow.png') });
  // The harness's toast mock uses antd's static message, which warns; the real SDK toast is not involved.
  expect(errors.filter((e) => !e.includes('[antd: message]'))).toEqual([]);
});

test('shipping: external carrier and tracking number are plain fields', async ({ page }) => {
  test.skip(app !== 'shipping', 'shipping only');
  await open(page, 390, 844, 'light', '/shipments');
  const card = page.getByRole('article', { name: /^EX-2203/ });
  await card.click();
  await page.getByRole('combobox', { name: 'Transportadora' }).fill('Total Express');
  await page.getByLabel('Número de rastreio').fill('TX123');
  await page.waitForTimeout(600);
  await page.getByLabel('Número de rastreio').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(dir, 'mobile-light-external-carrier.png') });
  await page.locator('.ant-drawer-close').click();
  await expect(card).toContainText('Total Express');
  await card.click();
  await expect(page.getByLabel('Número de rastreio')).toHaveValue('TX123');
});
