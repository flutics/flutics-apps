import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';

// Stage 1 skeleton: one desktop shot per main page, plus mobile for two pages.
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../docs/screens/cadastro');

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

const desktopViews = [
  { name: 'cargos', hash: '#/' },
  { name: 'candidatos', hash: '#/candidatos' },
  { name: 'partidos', hash: '#/partidos' },
  { name: 'fotos', hash: '#/fotos' },
  { name: 'links', hash: '#/links' },
  { name: 'resultados', hash: '#/resultados' },
];

const mobileViews = [
  { name: 'cargos-mobile', hash: '#/' },
  { name: 'resultados-mobile', hash: '#/resultados' },
];

async function shot(page: Page, size: { width: number; height: number }, hash: string, file: string) {
  await page.setViewportSize(size);
  await page.goto(`http://127.0.0.1:5340/?theme=light${hash}`);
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
