import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';

// Stage 1 skeleton: one desktop shot per main page, plus mobile for the board.
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../docs/screens/roadmap');

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

const desktopViews = [
  { name: 'quadro', hash: '#/' },
  { name: 'lista', hash: '#/lista' },
  { name: 'sprints', hash: '#/sprints' },
  { name: 'issue', hash: '#/issue/FLU-101' },
  { name: 'ajustes', hash: '#/ajustes' },
];

const mobileViews = [
  { name: 'quadro-mobile', hash: '#/' },
  { name: 'lista-mobile', hash: '#/lista' },
];

async function shot(page: Page, size: { width: number; height: number }, hash: string, file: string) {
  await page.setViewportSize(size);
  await page.goto(`http://127.0.0.1:5330/?theme=light${hash}`);
  await page.waitForTimeout(400);
  const full = await page.evaluate(() => document.documentElement.scrollHeight);
  if (full > size.height) {
    await page.setViewportSize({ width: size.width, height: full });
    await page.waitForTimeout(150);
  }
  await page.screenshot({ path: path.join(dir, file) });
}

for (const { name, hash } of desktopViews) {
  test(`stage1 desktop ${name}`, async ({ page }) => {
    await shot(page, desktop, hash, `stage1-${name}.png`);
  });
}

for (const { name, hash } of mobileViews) {
  test(`stage1 mobile ${name}`, async ({ page }) => {
    await shot(page, mobile, hash, `stage1-${name}.png`);
  });
}
