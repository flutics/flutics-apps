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
