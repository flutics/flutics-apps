import path from 'node:path';
import { test, type Page } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';
import { CONVERSATION_ID, NOW } from './fixtures/sampleData';
import { shotsDir } from '../../../tools/shots';

// Step-2 approval set: every screen in four data states (mock SDK ?state=), clock frozen so SLA and reply-window text is stable.
const dir = shotsDir('inbox');
const STATES = ['populated', 'empty', 'loading', 'error'] as const;

const views = [
  { name: 'conversas', hash: '#/' },
  { name: 'conversa', hash: `#/conversas/${CONVERSATION_ID}` },
  { name: 'respostas', hash: '#/respostas' },
  { name: 'canais', hash: '#/canais' },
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
  const errors = attachPageHealth(page);
  await page.clock.setFixedTime(new Date(NOW));
  await page.setViewportSize(size);
  await page.goto(`http://127.0.0.1:5310/?theme=${theme}${state === 'populated' ? '' : `&state=${state}`}${hash}`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);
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
    }

    test(`${state} mobile ${theme} contato`, async ({ page }) => {
      await open(page, viewports.mobile, theme, state, `#/conversas/${CONVERSATION_ID}`);
      const button = page.getByRole('button', { name: 'Contato' });
      if (await button.count()) {
        await button.click();
        await page.waitForTimeout(500);
      }
      await assertNoHorizontalOverflow(page);
      await page.screenshot({ path: path.join(dir, state, `mobile-${theme}-contato.png`) });
    });
  }
}
