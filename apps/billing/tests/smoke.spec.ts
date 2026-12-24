import { expect, test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';

const base = 'http://127.0.0.1:5200/';
const routes = ['/', '/faturas', '/pagar', '/pagamentos', '/conciliacao', '/importar', '/ajustes'];

async function load(page: import('@playwright/test').Page, width: number, hash: string) {
  const errors = attachPageHealth(page);
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`${base}?theme=light${hash}`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);
  return errors;
}

for (const hash of routes) {
  const name = hash === '/' ? 'recebiveis' : hash.slice(1);
  test(`desktop ${name}`, async ({ page }) => {
    expect(await load(page, 1440, `#${hash}`)).toEqual([]);
  });
  test(`mobile ${name}`, async ({ page }) => {
    await load(page, 390, `#${hash}`);
    await assertNoHorizontalOverflow(page);
  });
}