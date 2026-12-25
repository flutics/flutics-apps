import { expect, test, type Page } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';
import { INVOICE_ID, ORDER_ID } from './fixtures/sampleData';

const base = 'http://127.0.0.1:5200/';

async function open(page: Page, width: number, hash: string) {
  const errors = attachPageHealth(page);
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().startsWith('Warning:')) errors.push(msg.text());
  });
  await page.setViewportSize({ width, height: width < 500 ? 844 : 800 });
  await page.goto(`${base}?theme=light${hash}`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);
  return errors;
}

const actions = (page: Page) =>
  page.evaluate(() => (window as unknown as { __actions?: { id?: string; args?: Record<string, unknown> }[] }).__actions ?? []);

for (const [name, width] of [['desktop', 1280], ['mobile', 390]] as const) {
  test(`${name}: three-way PO matching shows Conferido, Parcial and Divergência`, async ({ page }) => {
    const errors = await open(page, width, '#/pagar');
    const conferido = page.getByRole('row', { name: /Metalúrgica Aurora/ });
    const parcial = page.getByRole('row', { name: /Vidraria Horizonte/ });
    const divergente = page.getByRole('row', { name: /Metalúrgica Sul/ });
    const unlinked = page.getByRole('row', { name: /Energia Sul/ });
    await expect(conferido).toContainText('Conferido');
    await expect(parcial).toContainText('Parcial');
    await expect(divergente).toContainText('Divergência');
    await expect(unlinked).not.toContainText(/Conferido|Parcial|Divergência/);

    await conferido.locator('.ant-table-row-expand-icon').click();
    await expect(page.getByText('Conferência do pedido (3 vias)')).toBeVisible();
    await expect(page.getByText('PO-26-0007 · Metalúrgica Aurora · Recebido')).toBeVisible();
    if (width < 500) {
      await expect(page.getByText('18.500,00').first()).toBeAttached();
      await assertNoHorizontalOverflow(page);
    }
    expect(errors).toEqual([]);
  });

  test(`${name}: bank reconciliation previews OFX, dedupes and reconciles lines`, async ({ page }) => {
    const errors = await open(page, width, '#/conciliacao');
    const incoming = page.getByRole('row', { name: /PIX Hotel Serra Azul NF/ });
    await expect(incoming).toContainText('NF-26-0001');
    await incoming.getByRole('button', { name: 'Conciliar' }).click();
    await expect.poll(async () => (await actions(page)).find((a) => a.id === 'reconcile_bank_transaction')?.args).toMatchObject({
      type: 'invoice',
      target_id: INVOICE_ID,
      id: 'bk-pending-1',
    });

    const outgoing = page.getByRole('row', { name: /Pagamento Energia Sul/ });
    await outgoing.getByRole('button', { name: 'Conciliar' }).click();
    await expect.poll(async () => (await actions(page)).filter((a) => a.id === 'reconcile_bank_transaction').length).toBe(2);

    const firstRow = page.getByRole('row', { name: /PIX Hotel Serra Azul NF/ });
    await firstRow.getByRole('button', { name: 'Ignorar' }).click();
    await expect(page.getByText('Ignorar este lançamento?')).toBeVisible();
    await page.locator('.ant-popover').filter({ hasText: 'Ignorar este lançamento?' }).getByRole('button', { name: 'OK', exact: true }).click();
    await expect.poll(async () => (await actions(page)).some((a) => a.id === 'ignore_bank_transaction' && a.args?.id === 'bk-pending-1')).toBe(true);

    await page.getByTitle('Ignorados').click();
    const tarifa = page.getByRole('row', { name: /Tarifa bancária/ });
    await expect(tarifa).toBeVisible();
    await tarifa.getByRole('button', { name: 'Restaurar' }).click();
    await expect.poll(async () => (await actions(page)).some((a) => a.id === 'restore_bank_transaction' && a.args?.id === 'bk-ignored')).toBe(true);

    await page.getByRole('button', { name: /Importar extrato \(CSV \/ OFX\)/ }).click();
    const ofx = `OFXHEADER:100
<OFX><CURDEF>BRL
<STMTTRN><DTPOSTED>20261220<TRNAMT>23120.00<FITID>fit-1<MEMO>PIX Hotel Serra</STMTTRN>
<STMTTRN><DTPOSTED>20261221<TRNAMT>oops<FITID>bad-1<MEMO>Linha ruim</STMTTRN>
<STMTTRN><DTPOSTED>20261222<TRNAMT>-150.25<FITID>new-1<MEMO>Novo lançamento</STMTTRN>
</OFX>`;
    await page.locator('input[type=file]').setInputFiles({ name: 'extrato.ofx', mimeType: 'application/x-ofx', buffer: Buffer.from(ofx) });
    await expect(page.getByText('Lançamento OFX 2: valor inválido.')).toBeVisible();
    await expect(page.getByText('Novo lançamento')).toBeVisible();
    await expect(page.getByText('Já importado')).toBeVisible();
    const importButton = page.getByRole('dialog').getByRole('button', { name: 'Importar 1 lançamento' });
    await expect(importButton).toBeVisible();
    await importButton.click();
    await expect.poll(async () => {
      const a = (await actions(page)).find((x) => x.id === 'import_bank_lines');
      return a ? JSON.parse(String(a.args?.lines)) : null;
    }).toEqual([expect.objectContaining({ fitid: 'new-1', amount_minor: -15025, dedupe_key: expect.stringContaining('new-1|2026-12-22|-15025|novo lancamento|0') })]);
    if (width < 500) await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test(`${name}: invoice from a sales order keeps the open quantity and plan total`, async ({ page }) => {
    const errors = await open(page, width, `#/pedidos/${ORDER_ID}/faturar`);
    await expect(page.getByRole('heading', { name: 'Faturar PV-26-0142' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Cliente' }).click();
    await page.getByTitle('Hotel Serra Azul').click();
    await page.getByRole('button', { name: 'Emitir fatura' }).click();
    await expect.poll(async () => {
      const a = (await actions(page)).find((x) => x.id === 'invoice_from_order');
      return a?.args ?? null;
    }).toMatchObject({
      order_id: ORDER_ID,
      order_number: 'PV-26-0142',
      lines: [expect.objectContaining({ qty: 12, unit_price_minor: 289000 })],
      installments: [expect.objectContaining({ amount_minor: 3468000 })],
    });
    if (width < 500) await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });

  test(`${name}: credit note drawer issues an idempotent note for an invoice`, async ({ page }) => {
    const errors = await open(page, width, '#/creditos');
    await page.getByRole('button', { name: 'Nova nota de crédito' }).click();
    const drawer = page.getByRole('dialog', { name: 'Nova nota de crédito' });
    await expect(drawer).toBeVisible();
    await drawer.getByRole('combobox', { name: 'Fatura' }).click();
    await page.getByTitle(/NF-26-0001/).click();
    await drawer.getByLabel('Valor do crédito').fill('100');
    await drawer.getByLabel('Motivo').fill('Ajuste de teste');
    await drawer.getByRole('button', { name: 'Emitir nota' }).click();
    await expect.poll(async () => {
      const a = (await actions(page)).find((x) => x.id === 'issue_credit_note');
      return a?.args ?? null;
    }).toMatchObject({ invoice_id: INVOICE_ID, amount_minor: 10000, reason: 'Ajuste de teste' });
    const issued = (await actions(page)).find((x) => x.id === 'issue_credit_note');
    expect(typeof issued?.args?.client_ref).toBe('string');
    if (width < 500) await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
}
