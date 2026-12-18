import { expect, test } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';
import { ORDER_ID, QUOTE_ID } from './fixtures/sampleData';

const base = 'http://127.0.0.1:5202/';
const here = path.dirname(fileURLToPath(import.meta.url));

function attachWorkflowHealth(page: import('@playwright/test').Page) {
  const errors = attachPageHealth(page);
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  return errors;
}

async function load(page: import('@playwright/test').Page, width: number, hash: string) {
  const errors = attachWorkflowHealth(page);
  await page.addInitScript(() => {
    (window as unknown as { __openedUrls?: string[] }).__openedUrls = [];
    window.open = (url) => {
      (window as unknown as { __openedUrls?: string[] }).__openedUrls!.push(String(url));
      return null;
    };
  });
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`${base}?theme=light${hash}`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);
  return errors;
}

test('quotes drawer validation, detail actions and billing handoff', async ({ page }) => {
  const errors = await load(page, 1440, '#/orcamentos');
  await page.getByRole('button', { name: 'Novo orçamento' }).click();
  const drawer = page.getByRole('dialog', { name: 'Novo orçamento' });
  await expect(drawer).toBeVisible();
  await drawer.getByRole('button', { name: 'Criar orçamento' }).click();
  await expect(drawer.getByText('Escolha a empresa')).toBeVisible();
  await drawer.getByRole('button', { name: 'Cancelar' }).click();
  await expect(drawer).toBeHidden();

  await page.goto(`${base}?theme=light#/orcamentos/${QUOTE_ID}`);
  await page.reload();
  await page.waitForTimeout(400);
  await expect(page.getByRole('button', { name: 'Aceitar e gerar pedido' })).toBeVisible();

  await page.goto(`${base}?theme=light#/pedidos/${ORDER_ID}`);
  await page.reload();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Faturar' }).click();
  const opened = await page.evaluate(() => (window as unknown as { __openedUrls?: string[] }).__openedUrls ?? []);
  expect(opened.some((u) => u.includes('/apps/billing') && u.includes(`/pedidos/${ORDER_ID}/faturar`))).toBe(true);
  expect(errors).toEqual([]);
});

test('quote drawer fits mobile viewport', async ({ page }) => {
  await load(page, 390, '#/orcamentos');
  await page.getByRole('button', { name: 'Novo orçamento' }).click();
  await expect(page.getByRole('dialog', { name: 'Novo orçamento' })).toBeVisible();
  await assertNoHorizontalOverflow(page);
});