import { expect, test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow } from '../../../tools/screenshot-page';

// Dolibarr-style export: BOM, semicolons, quoted field with a delimiter inside.
const CSV = '\uFEFFRef.;Label;Preço Unit. (liq.)\r\nSKU-1;"Painel; LED 40W";"1.234,56"\r\nSKU-2;Cabo;9,90\r\n;Sem sku;1,00\r\n';

for (const [name, width, height] of [['desktop', 1280, 800], ['mobile', 390, 844]] as const) {
  test(`${name} item CSV import flow`, async ({ page }) => {
    const errors = attachPageHealth(page);
    await page.setViewportSize({ width, height });
    await page.goto('http://127.0.0.1:5201/?theme=light#/');
    if (width < 768) {
      await page.getByRole('button', { name: 'Mais ações' }).first().click();
      await page.getByText('Importar CSV').click();
    } else {
      await page.getByRole('button', { name: /Importar CSV/ }).click();
    }
    await page.locator('input[type=file]').setInputFiles({ name: 'itens.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
    await expect(page.getByText('Painel; LED 40W')).toBeVisible();
    await expect(page.getByText(/SKU obrigatório/).first()).toBeVisible();
    await page.screenshot({ path: `test-results/item-import-preview-${name}.png` });
    await assertNoHorizontalOverflow(page);
    await page.getByRole('dialog').getByRole('button', { name: 'Importar', exact: true }).click();
    await expect(page.getByText('Importados')).toBeVisible();
    await expect(page.getByText('SKU obrigatório').first()).toBeVisible();
    await page.screenshot({ path: `test-results/item-import-result-${name}.png` });
    await assertNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
  });
}
