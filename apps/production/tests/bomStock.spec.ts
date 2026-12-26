import path from 'node:path';
import { expect, test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';
import { shotsDir } from '../../../tools/shots';

const base = 'http://127.0.0.1:5203/';

type Call = { id: string; args: Record<string, unknown> };

function attachWorkflowHealth(page: import('@playwright/test').Page) {
  const errors = attachPageHealth(page);
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().startsWith('Warning:')) errors.push(msg.text());
  });
  return errors;
}

async function load(page: import('@playwright/test').Page, hash: string, theme = 'light') {
  const errors = attachWorkflowHealth(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}?theme=${theme}${hash}`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);
  return errors;
}

async function calls(page: import('@playwright/test').Page): Promise<Call[]> {
  return page.evaluate(() => (window as unknown as { __mock: { calls: Call[] } }).__mock.calls);
}

test('BOM, ordem manual, falta de material e conclusão com estoque', async ({ page }) => {
  const errors = await load(page, '#/bom');

  await page.getByRole('button', { name: 'Nova lista' }).click();
  const dialog = page.getByRole('dialog', { name: /Nova lista/i });
  await dialog.getByLabel('Produto').fill('Produto teste');
  await dialog.getByLabel('Nome do material 1').fill('Material');
  const compSku = dialog.locator('.pr-bom-row').getByRole('combobox');
  await compSku.click();
  await page.keyboard.type('PARAF-M8');
  await page.keyboard.press('Enter');
  await expect(compSku).toHaveValue('PARAF-M8');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();

  await page.getByRole('button', { name: 'Nova lista' }).click();
  const badDlg = page.getByRole('dialog', { name: /Nova lista/i });
  await badDlg.getByLabel('Produto').fill('Inválida');
  await badDlg.getByLabel('Nome do material 1').fill('Material');
  const badSku = badDlg.locator('.pr-bom-row').getByRole('combobox');
  await badSku.click();
  await badSku.pressSequentially('SKU-INEXISTENTE', { delay: 30 });
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option-content').filter({ hasText: /^SKU-INEXISTENTE$/ }).click();
  await badDlg.getByLabel('Quantidade 1').fill('1');
  await badDlg.getByRole('button', { name: 'Criar' }).click();
  await expect(page.locator('.ant-message-notice').getByText(/SKUs não existem no Estoque/)).toBeVisible();
  await badDlg.getByRole('button', { name: 'Cancelar' }).click();

  await page.getByRole('button', { name: 'Criar ordem' }).first().click();
  const orderDlg = page.getByRole('dialog', { name: /Ordem a partir da lista/i });
  await expect(orderDlg.getByText('CHAPA-AC')).toBeVisible();
  await expect(orderDlg.getByText('Falta 1')).toBeVisible();
  await expect(orderDlg.getByText('Custo estimado de materiais')).toBeVisible();
  await orderDlg.getByRole('button', { name: 'Criar ordem' }).click();
  await expect(orderDlg).toBeHidden();

  await page.getByRole('link', { name: 'Ordens' }).click();
  await page.waitForTimeout(400);
  await page.getByText('Mesa industrial').first().click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByText('Materiais necessários')).toBeVisible();
  await expect(drawer.getByText('Falta 1')).toBeVisible();

  const stepProducao = drawer.locator('.k-steps').getByText('Em produção');
  await stepProducao.click();
  const shortageDlg = page.getByRole('dialog', { name: 'Materiais em falta' });
  await expect(shortageDlg).toBeVisible();
  await shortageDlg.getByRole('button', { name: 'Iniciar mesmo assim' }).click();

  const produced = 2;
  await drawer.getByLabel('Quantidade produzida').fill(String(produced));
  await drawer.getByRole('button', { name: 'Apurar produção' }).click();
  await expect(drawer.getByRole('button', { name: 'Enviar para inspeção' })).toBeEnabled({ timeout: 10_000 });
  await drawer.getByRole('button', { name: 'Enviar para inspeção' }).click();
  await page.waitForTimeout(300);

  const concluida = drawer.locator('.k-steps').getByText('Concluída');
  await concluida.click();
  await page.waitForTimeout(400);
  const completeBefore = await page.evaluate(() =>
    (window as unknown as { __mock: { calls: Call[] } }).__mock.calls.filter((c) => c.id === 'complete_work_order').length,
  );
  expect(completeBefore).toBe(0);
  await expect(drawer.locator('.k-steps').getByText('Inspeção')).toBeVisible();

  await page.evaluate(([sku, qty]) => {
    (window as unknown as { __mock: { restock: (s: string, q: number) => void } }).__mock.restock(sku, qty);
  }, ['CHAPA-AC', 20]);

  await Promise.all([concluida.click(), concluida.click()]);
  await page.waitForTimeout(800);

  const all = await calls(page);
  const posts = all.filter((c) => c.id === 'inventory.post_work_order_stock_v1');
  const completes = all.filter((c) => c.id === 'complete_work_order');
  expect(posts).toHaveLength(1);
  expect(completes).toHaveLength(1);

  const moveStats = await page.evaluate(() => {
    const mock = (window as unknown as {
      __mock: { movementCount: (r: string) => number; onHand: (s: string) => number; latestOrder: () => { id: string } | null };
    }).__mock;
    const wo = mock.latestOrder();
    const id = wo?.id ?? '';
    return {
      moves: mock.movementCount(id),
      mesa: mock.onHand('MESA-01'),
    };
  });
  expect(moveStats.moves).toBe(4);
  expect(moveStats.mesa).toBe(produced);

  await expect(drawer.getByText('Entrada de produto acabado')).toBeVisible();
  await expect(drawer.getByRole('cell', { name: 'MESA-01' })).toBeVisible();
  await expect(drawer.getByText('Custo congelado')).toBeVisible();
  await expect(drawer.getByText('Materiais', { exact: true })).toBeVisible();

  const dir = shotsDir('production', 'e2e');
  await page.screenshot({ path: path.join(dir, 'desktop-light-order-complete.png') });

  expect(errors).toEqual([]);
});

for (const theme of ['light', 'dark'] as const) {
  test(`mobile ${theme}: sem overflow horizontal em ordens e materiais`, async ({ page }) => {
    const errors = attachWorkflowHealth(page);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const hash of ['#/orders', '#/bom']) {
      await page.goto(`${base}?theme=${theme}${hash}`);
      await page.waitForTimeout(400);
      await assertPageRendered(page, errors);
      await assertNoHorizontalOverflow(page);
    }
    expect(errors).toEqual([]);
  });
}