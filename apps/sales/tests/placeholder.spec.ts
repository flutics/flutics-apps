import path from 'node:path';
import { test, type Page } from '@playwright/test';
import { assertNoHorizontalOverflow } from '../../../tools/screenshot-page';
import { ACCOUNT_ID, ARCHITECT_ID, ORDER_ID } from './fixtures/sampleData';
import { shotsDir } from '../../../tools/shots';

// Step-2 approval set: every CRM screen in four data states (mock SDK ?state=), clock frozen for stable relative dates.
const dir = shotsDir('sales', 'placeholder');
const NOW = new Date('2026-11-26T15:00:00-03:00');
const STATES = ['populated', 'empty', 'loading', 'error'] as const;

const views = [
  { name: 'pedidos', hash: '#/' },
  { name: 'pedido', hash: `#/pedidos/${ORDER_ID}` },
  { name: 'pipeline-quadro', hash: '#/pipeline' },
  { name: 'pipeline-lista', hash: '#/pipeline/lista' },
  { name: 'empresas', hash: '#/empresas' },
  { name: 'empresa', hash: `#/empresas/${ACCOUNT_ID}` },
  { name: 'contatos', hash: '#/contatos' },
  { name: 'contato', hash: `#/contatos/${ARCHITECT_ID}` },
  { name: 'atividades', hash: '#/atividades' },
  { name: 'ajustes', hash: '#/ajustes' },
];

const viewports = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

// Grow the viewport to the page height so fixed/sticky shell parts render where they sit, not mid-stitch.
async function fullShot(page: Page, file: string) {
  const { width, height } = page.viewportSize()!;
  const full = await page.evaluate(() => document.documentElement.scrollHeight);
  if (full > height) {
    await page.setViewportSize({ width, height: full });
    await page.waitForTimeout(200);
  }
  await page.screenshot({ path: file });
}

async function open(page: Page, size: { width: number; height: number }, theme: string, state: string, hash: string) {
  await page.clock.setFixedTime(NOW);
  await page.setViewportSize(size);
  await page.goto(`http://127.0.0.1:5202/?theme=${theme}${state === 'populated' ? '' : `&state=${state}`}${hash}`);
  await page.waitForTimeout(600);
}

for (const state of STATES) {
  for (const theme of ['light', 'dark'] as const) {
    for (const [device, size] of Object.entries(viewports)) {
      for (const { name, hash } of views) {
        test(`${state} ${device} ${theme} ${name}`, async ({ page }) => {
          await open(page, size, theme, state, hash);
          if (device === 'mobile') await assertNoHorizontalOverflow(page);
          await fullShot(page, path.join(dir, state, `${device}-${theme}-${name}.png`));
        });
      }

      test(`${state} ${device} ${theme} busca`, async ({ page }) => {
        await open(page, size, theme, state, '#/pipeline');
        await page.keyboard.press('Control+k');
        await page.waitForTimeout(300);
        await page.keyboard.type(state === 'empty' ? 'zzz' : 'aurora');
        await page.waitForTimeout(400);
        if (device === 'mobile') await assertNoHorizontalOverflow(page);
        await page.screenshot({ path: path.join(dir, state, `${device}-${theme}-busca.png`) });
      });
    }
  }
}
