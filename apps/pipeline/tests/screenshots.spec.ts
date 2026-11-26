import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from '@playwright/test';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots/skeleton');

const views = [
  { name: 'quadro', hash: '#/' },
  { name: 'lista', hash: '#/lista' },
  { name: 'busca', hash: '#/busca' },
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
        await page.goto(`http://127.0.0.1:5300/?theme=${theme}${hash}`);
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(dir, `${device}-${theme}-${name}.png`), fullPage: true });
      });
    }
  }
}
