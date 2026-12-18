import path from 'node:path';
import { test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';
import { shotsDir } from '../../../tools/shots';

// SHOT_SET=before|after picks the output folder under ~/screenshots/inventory/.
const dir = shotsDir('inventory', process.env.SHOT_SET ?? 'after');
const base = 'http://127.0.0.1:5201/';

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
        const errors = attachPageHealth(page);
        await page.setViewportSize({ width, height });
        await page.goto(`${base}?theme=${theme}${hash}`);
        await page.waitForTimeout(400);
        await assertPageRendered(page, errors);
        if (device === 'mobile') await assertNoHorizontalOverflow(page);
        await page.screenshot({ path: path.join(dir, `${device}-${theme}-${name}.png`), fullPage });
      });
    }

    test(`${device} ${theme} busca`, async ({ page }) => {
      const errors = attachPageHealth(page);
      await page.setViewportSize({ width, height });
      await page.goto(`${base}?theme=${theme}#/`);
      await page.waitForTimeout(200);
      await page.keyboard.press('Control+k');
      await page.waitForTimeout(300);
      await page.keyboard.type('DV');
      await page.waitForTimeout(400);
      await assertPageRendered(page, errors);
      if (device === 'mobile') await assertNoHorizontalOverflow(page);
      await page.screenshot({ path: path.join(dir, `${device}-${theme}-busca.png`), fullPage });
    });
  }
}
