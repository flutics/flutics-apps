import { expect, test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';
import { OVERDUE_INVOICE_ID } from './fixtures/sampleData';

const base = 'http://127.0.0.1:5200/';

for (const [name, width, height] of [['desktop', 1280, 800], ['mobile', 390, 844]] as const) {
  test(`${name}: send overdue reminder`, async ({ page }) => {
    const errors = attachPageHealth(page);
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    await page.setViewportSize({ width, height });
    await page.goto(`${base}?theme=light#/faturas/${OVERDUE_INVOICE_ID}`);
    await page.waitForTimeout(500);
    await assertPageRendered(page, errors);
    await page.getByRole('button', { name: 'Enviar lembrete' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('.ant-modal-confirm-title')).toBeVisible();
    await expect(dialog.locator('.ant-modal-confirm-content').getByText(/@/)).toBeVisible();
    await expect(dialog.locator('.ant-modal-confirm-content').getByText(/R\$/)).toBeVisible();
    await page.screenshot({ path: `test-results/reminder-confirm-${name}.png` });
    await dialog.getByRole('button', { name: 'Enviar lembrete' }).click();
    await expect(page.getByText(/Último lembrete: \d{2}\/\d{2}\/\d{4}/)).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Enviar lembrete' })).toBeDisabled();
    await page.screenshot({ path: `test-results/reminder-sent-${name}.png` });
    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
}
