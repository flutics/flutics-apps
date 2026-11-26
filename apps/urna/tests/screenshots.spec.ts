import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';

// Stage 1 skeleton: the static ballot panel at mobile and desktop widths.
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../docs/screens/urna');

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

async function shot(page: Page, size: { width: number; height: number }, file: string) {
  await page.setViewportSize(size);
  await page.goto('http://127.0.0.1:5350/?theme=light');
  await page.waitForTimeout(400);
  const full = await page.evaluate(() => document.documentElement.scrollHeight);
  if (full > size.height) {
    await page.setViewportSize({ width: size.width, height: full });
    await page.waitForTimeout(150);
  }
  await page.screenshot({ path: path.join(dir, file) });
}

test('stage1 mobile urna', async ({ page }) => {
  await shot(page, mobile, 'stage1-urna.png');
});

test('stage1 desktop urna', async ({ page }) => {
  await shot(page, desktop, 'stage1-urna-desktop.png');
});
