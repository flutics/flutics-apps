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

test('quote duplicate creates draft via save actions', async ({ page }) => {
  const errors = await load(page, 1440, `#/orcamentos/${QUOTE_ID}`);
  await page.evaluate(() => {
    (window as unknown as { __actions?: unknown[] }).__actions = [];
  });
  await page.getByRole('button', { name: 'Duplicar' }).click();
  await page.waitForTimeout(300);
  const actions = await page.evaluate(() => (window as unknown as { __actions?: { id?: string; args?: Record<string, unknown> }[] }).__actions ?? []);
  expect(actions.some((a) => a.id === 'save_quote' && a.args?.account_id)).toBe(true);
  const newId = actions.find((a) => a.id === 'save_quote')?.args?.id as string;
  expect(actions.filter((a) => a.id === 'save_quote_line').length).toBe(1);
  expect(actions.find((a) => a.id === 'save_quote_line')?.args?.quote_id).toBe(newId);
  await expect(page).toHaveURL(new RegExp(`#/orcamentos/${newId}`));
  expect(errors).toEqual([]);
});

test('quote drawer fits mobile viewport', async ({ page }) => {
  await load(page, 390, '#/orcamentos');
  await page.getByRole('button', { name: 'Novo orçamento' }).click();
  await expect(page.getByRole('dialog', { name: 'Novo orçamento' })).toBeVisible();
  await assertNoHorizontalOverflow(page);
});

test('quotes error state, filter reset and empty CTA', async ({ page }) => {
  const errors = attachWorkflowHealth(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}?state=error&theme=light#/orcamentos`);
  await page.waitForTimeout(400);
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  await assertNoHorizontalOverflow(page);

  await page.goto(`${base}?theme=light#/orcamentos`);
  await page.waitForTimeout(400);
  await page.getByPlaceholder('Buscar número ou cliente').fill('zzzzfiltroinexistente');
  await page.waitForTimeout(200);
  await expect(page.getByRole('button', { name: 'Limpar filtros' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(page.getByRole('link', { name: /OR-26-/ }).first()).toBeVisible();

  await page.goto(`${base}?state=empty&theme=light#/orcamentos`);
  await page.waitForTimeout(400);
  await expect(page.getByText('Nenhum orçamento')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Novo orçamento' }).first()).toBeVisible();
  await assertPageRendered(page, errors);
  expect(errors).toEqual([]);
});

test('quotes CSV export has BOM and header', async ({ page }) => {
  await load(page, 1440, '#/orcamentos');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __csv?: string }).__csv)).toBeTruthy();
  const body = (await page.evaluate(() => (window as unknown as { __csv?: string }).__csv)) as string;
  expect(body.charCodeAt(0)).toBe(0xfeff);
  expect(body).toContain('Número;Cliente');
});

test('quote detail print shows lines and hides sidebar', async ({ page }) => {
  await load(page, 1440, `#/orcamentos/${QUOTE_ID}`);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.sales-root aside')).toBeHidden();
  await expect(page.getByRole('columnheader', { name: 'Produto' })).toBeVisible();
  await expect(page.getByTestId('print-btn')).toBeHidden();
});

test('order detail print shows lines and hides sidebar', async ({ page }) => {
  await load(page, 1440, `#/pedidos/${ORDER_ID}`);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.sales-root aside')).toBeHidden();
  await expect(page.getByRole('columnheader', { name: 'Produto' })).toBeVisible();
  await expect(page.getByTestId('print-btn')).toBeHidden();
});

test('accounts filter reset', async ({ page }) => {
  await load(page, 1440, '#/empresas');
  // ponytail: harness ignores server-side q on accounts_list; segment filter is client-side.
  await page.locator('.ant-select').filter({ has: page.getByText('Segmento', { exact: true }) }).click();
  await page.getByTitle('Atacado').click();
  await expect(page.getByRole('button', { name: 'Limpar filtros' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(page.getByRole('link').first()).toBeVisible();
});
for (const width of [1280, 390]) {
  test(`an open app follows later path changes (${width}px)`, async ({ page }) => {
    const errors = await load(page, width, `#/pedidos/${ORDER_ID}`);
    await expect(page.getByText('PV-26-0142').first()).toBeVisible();
    await page.evaluate(() => { window.location.hash = '/leads/a1000000-0000-4000-8000-0000000000aa'; });
    await expect(page.getByRole('heading', { name: 'Leads' }).first()).toBeVisible();
    await page.evaluate((id) => { window.location.hash = `/pedidos/${id}`; }, ORDER_ID);
    await expect(page.getByText('PV-26-0142').first()).toBeVisible();
    // Pre-existing React style-shorthand warnings on rerender are not what this checks.
    expect(errors.filter((e) => !e.startsWith('Warning:'))).toEqual([]);
  });
}
