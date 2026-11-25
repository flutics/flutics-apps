import path from 'node:path';
import { test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots');

const views = [
  { name: 'estoque', hash: '#/' },
  { name: 'alertas', hash: '#/alertas' },
  { name: 'minutas', hash: '#/minutas/d1' },
  { name: 'fornecedores', hash: '#/fornecedores' },
  { name: 'movimentar', hash: '#/movimentar' },
];

for (const theme of ['light', 'dark'] as const) {
  for (const { name, hash } of views) {
    test(`desktop ${theme} ${name}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`http://127.0.0.1:5199/?theme=${theme}${hash}`);
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(dir, `desktop-${theme}-${name}.png`), fullPage: true });
    });
  }
}

test('mobile light estoque', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:5199/?theme=light&route=/');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(dir, 'mobile-light-estoque.png'), fullPage: true });
});

test('mobile dark estoque', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('http://127.0.0.1:5199/?theme=dark&route=/');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(dir, 'mobile-dark-estoque.png'), fullPage: true });
});