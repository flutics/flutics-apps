import path from 'node:path';
import { test } from '@playwright/test';

const dir = '/home/t3/screenshots/homework';
const views = [
  { name: 'turmas', hash: '#/' },
  { name: 'tarefas', hash: '#/tarefas' },
  { name: 'correcao', hash: '#/correcao' },
];
const sizes = [
  { suffix: '', width: 1440, height: 900 },
  { suffix: '-mobile', width: 390, height: 844 },
];
for (const v of views) {
  for (const s of sizes) {
    test(`${v.name}${s.suffix}`, async ({ page }) => {
      await page.setViewportSize({ width: s.width, height: s.height });
      await page.goto(`http://127.0.0.1:5340/?theme=light${v.hash}`);
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(dir, `${v.name}${s.suffix}.png`) });
    });
  }
}
