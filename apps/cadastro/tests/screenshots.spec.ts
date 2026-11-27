import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { NOW } from './fixtures/sampleData';

// Stage 2 full UI: key pages populated (desktop + mobile), an empty list, and dark mode.
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../docs/screens/cadastro');

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };

async function open(page: Page, size: { width: number; height: number }, theme: string, hash: string, state?: string) {
  await page.clock.setFixedTime(new Date(NOW));
  await page.setViewportSize(size);
  await page.goto(`http://127.0.0.1:5340/?theme=${theme}${state ? `&state=${state}` : ''}${hash}`);
  await page.waitForTimeout(450);
}

async function shot(page: Page, file: string, size: { width: number; height: number }) {
  const full = await page.evaluate(() => document.documentElement.scrollHeight);
  if (full > size.height) {
    await page.setViewportSize({ width: size.width, height: full });
    await page.waitForTimeout(150);
  }
  await page.screenshot({ path: path.join(dir, file) });
}

const desktopViews = [
  { name: 'cargos', hash: '#/' },
  { name: 'candidatos', hash: '#/candidatos' },
  { name: 'partidos', hash: '#/partidos' },
  { name: 'fotos', hash: '#/fotos' },
  { name: 'links', hash: '#/links' },
  { name: 'resultados', hash: '#/resultados' },
];
for (const { name, hash } of desktopViews) {
  test(`stage2 desktop ${name}`, async ({ page }) => {
    await open(page, desktop, 'light', hash);
    await shot(page, `stage2-${name}.png`, desktop);
  });
}

const mobileViews = [
  { name: 'cargos-mobile', hash: '#/' },
  { name: 'candidatos-mobile', hash: '#/candidatos' },
  { name: 'partidos-mobile', hash: '#/partidos' },
  { name: 'fotos-mobile', hash: '#/fotos' },
  { name: 'links-mobile', hash: '#/links' },
  { name: 'resultados-mobile', hash: '#/resultados' },
];
for (const { name, hash } of mobileViews) {
  test(`stage2 mobile ${name}`, async ({ page }) => {
    await open(page, mobile, 'light', hash);
    await shot(page, `stage2-${name}.png`, mobile);
  });
}

test('stage2 desktop partidos-empty', async ({ page }) => {
  await open(page, desktop, 'light', '#/partidos', 'empty');
  await shot(page, 'stage2-partidos-empty.png', desktop);
});

for (const [name, hash] of [['resultados-dark', '#/resultados'], ['candidatos-dark', '#/candidatos']] as const) {
  test(`stage2 desktop ${name}`, async ({ page }) => {
    await open(page, desktop, 'dark', hash);
    await shot(page, `stage2-${name}.png`, desktop);
  });
}
