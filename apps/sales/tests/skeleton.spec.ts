import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, type Page } from '@playwright/test';
import { ACCOUNT_ID, CONTACT_ID, ORDER_ID } from './fixtures/sampleData';

// CRM skeleton approval shots (step 1); step-2 baselines stay in docs/screenshots/.
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots/skeleton');

// Grow the viewport to the page height so fixed/sticky shell parts (tab bar, sidebar) render where they sit, not mid-stitch.
async function fullShot(page: Page, file: string) {
  const { width, height } = page.viewportSize()!;
  const full = await page.evaluate(() => document.documentElement.scrollHeight);
  if (full > height) {
    await page.setViewportSize({ width, height: full });
    await page.waitForTimeout(200);
  }
  await page.screenshot({ path: file });
}

const views = [
  { name: 'pedidos', hash: '#/' },
  { name: 'pedido', hash: `#/pedidos/${ORDER_ID}` },
  { name: 'pipeline-quadro', hash: '#/pipeline' },
  { name: 'pipeline-lista', hash: '#/pipeline/lista' },
  { name: 'empresas', hash: '#/empresas' },
  { name: 'empresa', hash: `#/empresas/${ACCOUNT_ID}` },
  { name: 'contatos', hash: '#/contatos' },
  { name: 'contato', hash: `#/contatos/${CONTACT_ID}` },
  { name: 'atividades', hash: '#/atividades' },
  { name: 'ajustes', hash: '#/ajustes' },
];

const viewports = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

for (const theme of ['light', 'dark'] as const) {
  for (const [device, size] of Object.entries(viewports)) {
    for (const { name, hash } of views) {
      test(`${device} ${theme} ${name}`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.goto(`http://127.0.0.1:5199/?theme=${theme}${hash}`);
        await page.waitForTimeout(700);
        await fullShot(page, path.join(dir, `${device}-${theme}-${name}.png`));
      });
    }

    test(`${device} ${theme} busca`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto(`http://127.0.0.1:5199/?theme=${theme}#/pipeline`);
      await page.waitForTimeout(500);
      await page.keyboard.press('Control+k');
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(dir, `${device}-${theme}-busca.png`) });
    });
  }
}
