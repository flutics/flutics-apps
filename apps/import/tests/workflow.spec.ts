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
  await expect(page.getByText(/Novos\s*2/).first()).toBeVisible();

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

test('CSV template download buttons', async ({ page }) => {
  const errors = attachWorkflowHealth(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}?theme=light`);
  await page.waitForTimeout(400);
  await assertPageRendered(page, errors);
  await expect(page.getByRole('button', { name: 'Baixar modelo CSV' })).toHaveCount(10);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar modelo CSV' }).first().click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/modelo-customers/);
  expect(errors).toEqual([]);
});

test('invalid CSV shows export errors button after analysis', async ({ page }) => {
  const errors = attachWorkflowHealth(page);
  await page.setViewportSize({ width: 1440, height: 844 });
  await page.goto(`${base}?theme=light`);
  await page.waitForTimeout(400);

  const badCsv = 'Id;Name;Nome alternativo;Código de Cliente;Endereço;CEP;Município;Estado/Província;Country;Código do país;Phone;E-mail;ID profissional 1;\n101;;;;;\n';
  await page.getByPlaceholder(/cole o conteúdo/i).first().fill(badCsv);
  await page.getByRole('button', { name: 'Analisar arquivos' }).click();
  await expect(page.getByRole('button', { name: 'Exportar erros (CSV)' })).toBeVisible();
  expect(errors).toEqual([]);
});