import { expect, test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';

const base = 'http://127.0.0.1:5204/';

async function load(page: import('@playwright/test').Page, width: number) {
  const errors = attachPageHealth(page);
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`${base}?theme=light`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);
  return errors;
}

test('desktop import', async ({ page }) => {
  expect(await load(page, 1280)).toEqual([]);
  await assertNoHorizontalOverflow(page);
});
test('mobile import', async ({ page }) => {
  await load(page, 390);
  await assertNoHorizontalOverflow(page);
});