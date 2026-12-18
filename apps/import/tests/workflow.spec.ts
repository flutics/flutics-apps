import { expect, test } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachPageHealth, assertPageRendered } from '../../../tools/screenshot-page';

const base = 'http://127.0.0.1:5204/';
const csvPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/fixtures/dolibarr/pt-customers.csv');

function attachWorkflowHealth(page: import('@playwright/test').Page) {
  const errors = attachPageHealth(page);
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  return errors;
}

test('customer CSV import flow', async ({ page }) => {
  const errors = attachWorkflowHealth(page);
  await page.setViewportSize({ width: 1440, height: 844 });
  await page.goto(`${base}?theme=light`);
  await page.waitForTimeout(400);
  await assertPageRendered(page, errors);

  const zone = page.getByRole('button', { name: /escolher o arquivo/i }).first();
  const chooser = page.waitForEvent('filechooser');
  await zone.click();
  const fc = await chooser;
  await fc.setFiles(csvPath);
  await page.getByRole('button', { name: 'Analisar arquivos' }).click();
  const novosSummary = page.locator('button, div').filter({ hasText: 'Novos' }).filter({ hasText: 'a criar' }).first();
  await expect(novosSummary).toContainText('2');

  await page.getByRole('button', { name: 'Importar registros válidos' }).click();
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await expect(page.getByText('Criados', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Nova importação' }).click();
  await expect(page.getByText('Nenhum arquivo ainda')).toBeVisible();

  const chooser2 = page.waitForEvent('filechooser');
  await zone.focus();
  await page.keyboard.press('Enter');
  await (await chooser2).setFiles(csvPath);
  expect(errors).toEqual([]);
});