import { expect, test } from '@playwright/test';
import { attachPageHealth, assertPageRendered } from '../../../tools/screenshot-page';
import { INVOICE_ID } from './fixtures/sampleData';

const base = 'http://127.0.0.1:5200/';

for (const [name, width, height] of [['desktop', 1280, 800], ['mobile', 390, 844]] as const) {
  test(`credit note print ${name}`, async ({ page }) => {
    const errors = attachPageHealth(page);
    await page.setViewportSize({ width, height });
    await page.goto(`${base}?theme=light#/creditos`);
    await page.getByTestId('credit-row-print').first().click();
    const frame = page.frameLocator('iframe[title="Nota de crédito"]');
    await expect(frame.getByText('NC-26-0001').first()).toBeVisible();
    await expect(frame.getByText('Desconto por avaria')).toBeVisible();
    await expect(page.getByTestId('credit-print-btn')).toBeVisible();
    // The iframe prints on its own; render the same document standalone in print media.
    const html = await page.locator('iframe[title="Nota de crédito"]').getAttribute('srcdoc');
    const doc = await page.context().newPage();
    await doc.setViewportSize({ width, height });
    await doc.setContent(html ?? '');
    await doc.emulateMedia({ media: 'print' });
    await expect(doc.getByText('Hotel Serra Azul').first()).toBeVisible();
    await expect(doc.getByText('NOTA DE CRÉDITO', { exact: false }).first()).toBeVisible();
    expect((await doc.pdf({ preferCSSPageSize: true })).length).toBeGreaterThan(1000);
    await doc.screenshot({ path: `test-results/credit-print-${name}.png`, fullPage: true });
    await doc.close();
    // The app page itself hides the modal in print media, so only the iframe document prints.
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.billing-root aside')).toBeHidden();
    await assertPageRendered(page, errors);
    expect(errors).toEqual([]);
  });

  test(`invoice print ${name}`, async ({ page }) => {
    const errors = attachPageHealth(page);
    await page.setViewportSize({ width, height });
    await page.goto(`${base}?theme=light#/faturas/${INVOICE_ID}`);
    await expect(page.getByTestId('print-btn')).toBeVisible();
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByTestId('print-btn')).toBeHidden();
    await expect(page.locator('.billing-root aside')).toBeHidden();
    await expect(page.locator('.print-only').first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}
