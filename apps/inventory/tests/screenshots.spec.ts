import path from 'node:path';
import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// SHOT_SET=before|after picks the output folder under docs/screenshots/.
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots', process.env.SHOT_SET ?? 'after');
const base = 'http://127.0.0.1:5199/';

const views = [
  { name: 'estoque', hash: '#/' },
  { name: 'item', hash: '#/item/i1' },
  { name: 'alertas', hash: '#/alertas' },
  { name: 'minutas', hash: '#/minutas' },
  { name: 'minuta-detail', hash: '#/minutas/d1' },
  { name: 'fornecedores', hash: '#/fornecedores' },
  { name: 'fornecedor-detail', hash: '#/fornecedores/s1' },
  { name: 'movimentar', hash: '#/movimentar' },
  { name: 'montagem', hash: '#/montagem' },
];

const devices = [
  { device: 'desktop', width: 1440, height: 900, fullPage: true },
  { device: 'mobile', width: 390, height: 844, fullPage: false },
] as const;

for (const { device, width, height, fullPage } of devices) {
  for (const theme of ['light', 'dark'] as const) {
    for (const { name, hash } of views) {
      test(`${device} ${theme} ${name}`, async ({ page }) => {
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.setViewportSize({ width, height });
        await page.goto(`${base}?theme=${theme}${hash}`);
        await page.waitForTimeout(400);
        await page.screenshot({ path: path.join(dir, `${device}-${theme}-${name}.png`), fullPage });
        expect(errors).toEqual([]);
      });
    }

    test(`${device} ${theme} busca`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`${base}?theme=${theme}#/`);
      await page.waitForTimeout(200);
      await page.keyboard.press('Control+k');
      await page.waitForTimeout(300);
      await page.keyboard.type('DV');
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(dir, `${device}-${theme}-busca.png`), fullPage });
    });
  }
}
