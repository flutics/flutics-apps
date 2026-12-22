import { expect, test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';
import { INVOICE_ID } from './fixtures/sampleData';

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

test('invoices import shortcut and payment modal formatting', async ({ page }) => {
  const errors = await load(page, 1440, '#/faturas');
  await page.getByRole('button', { name: 'Gerar do pedido' }).click();
  await expect(page).toHaveURL(/#\/importar/);

  await page.goto(`${base}?theme=light#/faturas/${INVOICE_ID}`);
  await page.reload();
  await page.waitForTimeout(400);
  await expect(page.getByRole('row').filter({ hasText: /Em aberto|Vencida|Paga/ })).toHaveCount(3);
  await page.getByRole('button', { name: 'Registrar pagamento' }).click();
  const modal = page.getByRole('dialog', { name: 'Registrar pagamento' });
  await expect(modal).toBeVisible();
  await expect(modal.getByRole('spinbutton', { name: 'Valor recebido' })).toHaveValue('23.120,00');
  await modal.getByRole('button', { name: 'Cancelar' }).click();
  await expect(modal).toBeHidden();
  expect(errors).toEqual([]);
});

test('invoices CSV export has BOM and header', async ({ page }) => {
  await load(page, 1440, '#/faturas');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __csv?: string }).__csv)).toBeTruthy();
  const body = (await page.evaluate(() => (window as unknown as { __csv?: string }).__csv)) as string;
  expect(body.charCodeAt(0)).toBe(0xfeff);
  expect(body).toContain('Número;Cliente');
});

test('invoice detail print shows lines and hides sidebar', async ({ page }) => {
  await load(page, 1440, `#/faturas/${INVOICE_ID}`);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.billing-root aside')).toBeHidden();
  await expect(page.getByRole('columnheader', { name: 'Descrição' })).toBeVisible();
  await expect(page.getByTestId('print-btn')).toBeHidden();
  await expect(page.locator('.print-only').getByText('Lumina Bronze', { exact: true })).toBeVisible();
});

test('invoice detail fits mobile viewport', async ({ page }) => {
  await load(page, 390, `#/faturas/${INVOICE_ID}`);
  await assertNoHorizontalOverflow(page);
});

test('error state retry on list routes', async ({ page }) => {
  for (const hash of ['#/faturas', '#/clientes'] as const) {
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

test('invoices overdue filter and duplicate drawer', async ({ page }) => {
  const errors = await load(page, 390, '#/faturas');
  await expect(page.getByRole('row', { name: /NF-26-0001/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /NF-26-0002/ })).toBeVisible();
  await page.getByText('Vencidas · 1').click();
  await expect(page.getByRole('row', { name: /NF-26-0002/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /NF-26-0001/ })).toHaveCount(0);
  await page.getByText('Todas', { exact: true }).click();
  await expect(page.getByRole('row', { name: /NF-26-0001/ })).toBeVisible();

  await page.goto(`${base}?theme=light#/faturas/${INVOICE_ID}`);
  await page.reload();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: 'Duplicar' }).click();
  const drawer = page.getByRole('dialog', { name: 'Nova fatura' });
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText('Hotel Serra Azul', { timeout: 15_000 });
  await expect(drawer.getByRole('textbox', { name: 'Descrição' }).first()).toHaveValue('Pendente Aurora Ø40');
  await drawer.getByRole('button', { name: 'Cancelar' }).click();
  expect(errors).toEqual([]);
});

test('recurring templates list renders', async ({ page }) => {
  const errors = await load(page, 390, '#/recorrentes');
  await expect(page.getByRole('heading', { name: 'Faturas recorrentes' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Assinatura luminárias/ })).toBeVisible();
  await expect(page.getByText('Pendente').first()).toBeVisible();
  await assertNoHorizontalOverflow(page);
  expect(errors).toEqual([]);
});

test('empty workspace CTA on invoices', async ({ page }) => {
  await load(page, 1440, '#/faturas');
  await page.goto(`${base}?state=empty&theme=light#/faturas`);
  await page.waitForTimeout(400);
  await expect(page.getByText('Nenhuma fatura')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nova fatura' }).first()).toBeVisible();
});

for (const width of [1280, 390]) {
  test(`recurring note and unconfigured mailer toast at ${width}`, async ({ page }) => {
    const errors = await load(page, width, '#/recorrentes');
    await expect(page.getByText('geram faturas automaticamente uma vez por dia')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.goto(`${base}?theme=light&mail=unconfigured#/faturas/${INVOICE_ID}`);
    await page.reload();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: /Mais|Ações/ }).first().click();
    await page.getByText('Enviar por e-mail').click();
    await expect(page.getByRole('status').filter({ hasText: 'Configure um remetente de e-mail na célula' })).toBeVisible();
    expect(errors.filter((e) => !/503|email from address/.test(e))).toEqual([]);
  });
}
