import { expect, test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';

const base = 'http://127.0.0.1:5201/';

function attachWorkflowHealth(page: import('@playwright/test').Page) {
  const errors = attachPageHealth(page);
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  return errors;
}

async function load(page: import('@playwright/test').Page, hash: string) {
  const errors = attachWorkflowHealth(page);
  await page.setViewportSize({ width: 1440, height: 844 });
  await page.goto(`${base}?theme=light${hash}`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);
  return errors;
}

test('stock search, movement validation and nav targets', async ({ page }) => {
  const errors = await load(page, '#/movimentar');
  await page.getByRole('button', { name: /Registrar entrada/i }).click();
  await expect(page.getByText('Escolha o item')).toBeVisible();

  await page.goto(`${base}?theme=light#/`);
  await page.reload();
  await page.waitForTimeout(300);
  await page.locator('.inv-searchbtn').click();
  const search = page.getByRole('dialog');
  await expect(search).toBeVisible();
  await search.getByLabel('Buscar').fill('DV');
  await page.waitForTimeout(300);
  await expect(search.getByRole('button', { name: 'Itens', exact: true })).toBeVisible();
  await search.getByRole('button', { name: 'Itens', exact: true }).click();
  await expect(search.getByRole('button', { name: 'Itens', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await search.getByRole('button', { name: 'Alertas', exact: true }).click();
  await expect(search.getByRole('button', { name: 'Alertas', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await search.getByRole('button', { name: 'Tudo', exact: true }).click();

  await page.goto(`${base}?theme=light#/`);
  await page.reload();
  await page.waitForTimeout(200);
  await page.getByRole('link', { name: 'Minutas' }).click();
  await expect(page).toHaveURL(/#\/minutas/);
  await page.getByRole('link', { name: 'Montagem' }).click();
  await expect(page).toHaveURL(/#\/montagem/);
  expect(errors).toEqual([]);
});

test('restock navigates to movement with item preset', async ({ page }) => {
  const errors = await load(page, '#/');
  const row = page.getByRole('row', { name: /LG-CUSN10/ });
  await row.getByRole('button', { name: 'Repor estoque' }).click();
  await expect(page).toHaveURL(/#\/movimentar/);
  const route = await page.evaluate(() => (window as unknown as { __route?: { path: string; search: string } }).__route);
  expect(route?.search).toBe('?item=i2');
  await expect(page.locator('.ant-select-selection-item')).toContainText('LG-CUSN10', { timeout: 10_000 });
  await expect(page.getByRole('radio', { name: /Entrada/i })).toHaveAttribute('aria-checked', 'true');
  expect(errors).toEqual([]);
});

test('stock CSV export has BOM and header', async ({ page }) => {
  const errors = await load(page, '#/');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __csv?: string }).__csv)).toBeTruthy();
  const body = (await page.evaluate(() => (window as unknown as { __csv?: string }).__csv)) as string;
  expect(body.charCodeAt(0)).toBe(0xfeff);
  expect(body).toContain('SKU;Nome');
  expect(errors).toEqual([]);
});

test('error state retry on key list routes', async ({ page }) => {
  const routes = ['#/', '#/alertas', '#/minutas', '#/fornecedores'] as const;
  for (const hash of routes) {
    const errors = attachWorkflowHealth(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}?state=error&theme=light${hash}`);
    await page.reload(); // hash-only navigation does not re-read the route in the harness
    await page.waitForTimeout(400);
    await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await assertPageRendered(page, errors);
    expect(errors).toEqual([]);
  }
});