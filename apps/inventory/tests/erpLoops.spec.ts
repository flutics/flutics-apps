import { expect, test, type Page } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';

const base = 'http://127.0.0.1:5201/';

async function open(page: Page, width: number, hash: string) {
  const errors = attachPageHealth(page);
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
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
  test(`${name}: partially received PO shows history, receives the remainder and hides cancel`, async ({ page }) => {
    const errors = await open(page, width, '#/minutas/d2');
    await expect(page.getByText('MC-26-0028').last()).toBeVisible();
    await expect(page.getByText('Recebida em parte').first()).toBeVisible();
    await expect(page.getByText('Histórico de recebimentos')).toBeVisible();
    await expect(page.getByText('Recebimento de minuta · NF 123')).toBeVisible();
    await expect(page.getByText('4 / 10').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancelar', exact: true })).toHaveCount(0);

    await page.getByRole('button', { name: 'Receber' }).click();
    const modal = page.getByRole('dialog');
    await expect(modal.getByText('Restante: 6')).toBeVisible();
    await modal.getByLabel('Observação / NF').fill('NF 456');
    await modal.getByRole('button', { name: 'Registrar recebimento' }).click();
    await expect.poll(async () => (await actions(page)).find((a) => a.id === 'receive_draft_line')?.args).toMatchObject({
      line_id: 'l2-1',
      item_id: 'i5',
      qty: 6,
      location_id: 'loc1',
      reason: 'Recebimento de minuta · NF 456',
    });
    if (width < 500) await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
}
