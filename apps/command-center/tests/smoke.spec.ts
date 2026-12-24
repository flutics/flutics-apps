import { expect, test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';

const base = 'http://127.0.0.1:5203/';
const tabs = ['overview', 'stations', 'orders', 'alerts', 'analytics', 'rules'];

async function load(page: import('@playwright/test').Page, width: number, hash: string) {
  const errors = attachPageHealth(page);
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`${base}?theme=light#/${hash}`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);
  return errors;
}

for (const tab of tabs) {
  test(`desktop ${tab}`, async ({ page }) => {
    expect(await load(page, 1440, tab)).toEqual([]);
  });
  test(`mobile ${tab}`, async ({ page }) => {
    await load(page, 390, tab);
    await assertNoHorizontalOverflow(page);
  });
}

test('overview detail links to an app', async ({ page }) => {
  await load(page, 1440, 'overview');
  const link = page.locator('.cc-panel a[href*="/apps/"]').first();
  await expect(link).toBeVisible();
});

test('primeiros passos on overview', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await load(page, 1440, 'overview');

  const card = page.getByRole('region', { name: 'Primeiros passos' });
  await expect(card).toBeVisible();
  await expect(card.locator('a[href*="/apps/import"]')).toBeVisible();
  await expect(card.locator('a[href*="/apps/billing/pagar"]')).toBeVisible();
  await expect(card.locator('a[href*="/apps/billing/conciliacao"]')).toBeVisible();
  await expect(card.locator('a[href*="/apps/inventory/recebimento"]')).toBeVisible();

  await card.getByRole('button', { name: 'Dispensar' }).click();
  await expect(card).toBeHidden();
  await expect(page.getByRole('button', { name: 'Primeiros passos' })).toBeVisible();
  await context.close();
});

test('primeiros passos dismiss persists after reload', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await load(page, 1440, 'overview');
  await page.getByRole('button', { name: 'Dispensar' }).click();
  await page.reload();
  await page.waitForTimeout(500);
  await expect(page.getByRole('region', { name: 'Primeiros passos' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Primeiros passos' })).toBeVisible();
  await context.close();
});

test('primeiros passos reopen', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await load(page, 1440, 'overview');
  await page.getByRole('button', { name: 'Dispensar' }).click();
  await page.getByRole('button', { name: 'Primeiros passos' }).click();
  await expect(page.getByRole('region', { name: 'Primeiros passos' })).toBeVisible();
  await context.close();
});