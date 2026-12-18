import { expect, test } from '@playwright/test';
import { attachPageHealth, assertPageRendered } from '../../../tools/screenshot-page';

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