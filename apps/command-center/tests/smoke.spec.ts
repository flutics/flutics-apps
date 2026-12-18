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