import { expect, test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';

const base = 'http://127.0.0.1:5200/';

function attachWorkflowHealth(page: import('@playwright/test').Page) {
  const errors = attachPageHealth(page);
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  return errors;
}

async function load(page: import('@playwright/test').Page, width: number, hash: string) {
  const errors = attachWorkflowHealth(page);
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`${base}?theme=light${hash}`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);
  return errors;
}

test('recurring bill templates list renders on mobile', async ({ page }) => {
  const errors = await load(page, 390, '#/recorrentes');
  await page.getByRole('tab', { name: 'Contas a pagar recorrentes' }).click();
  await expect(page.getByRole('heading', { name: 'Contas a pagar recorrentes' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Imobiliária Centro/ })).toBeVisible();
  await assertNoHorizontalOverflow(page);
  expect(errors).toEqual([]);
});

test('pause and resume bill template and generate due bills', async ({ page }) => {
  const errors = await load(page, 1280, '#/recorrentes');
  await page.getByRole('tab', { name: 'Contas a pagar recorrentes' }).click();
  const dueRow = page.getByRole('row', { name: /Imobiliária Centro/ });
  await dueRow.getByRole('button', { name: 'Pausar' }).click();
  await expect(dueRow.getByText('Pausado')).toBeVisible();
  await dueRow.getByRole('button', { name: 'Retomar' }).click();
  await expect(dueRow.getByText('Ativo')).toBeVisible();

  await page.getByRole('button', { name: 'Gerar vencidas agora' }).click();
  await expect.poll(() =>
    page.evaluate(() => (window as unknown as { __actions?: { id?: string }[] }).__actions?.some((a) => a.id === 'generate_due_bill_templates')),
  ).toBe(true);

  await page.goto(`${base}?theme=light#/pagar`);
  await page.waitForTimeout(400);
  await expect(page.getByRole('row', { name: /ALUGUEL/ })).toBeVisible();

  await page.goto(`${base}?theme=light#/caixa`);
  await page.waitForTimeout(400);
  await expect(page.getByText('Imobiliária Centro').first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('paused bill template shows paused status', async ({ page }) => {
  await load(page, 390, '#/recorrentes');
  await page.getByRole('tab', { name: 'Contas a pagar recorrentes' }).click();
  await expect(page.getByRole('row', { name: /Limpeza Express/ })).toContainText('Pausado');
});