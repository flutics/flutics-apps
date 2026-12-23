import { expect, test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';

for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  test(`fluxo de caixa ${w}x${h}`, async ({ page }) => {
    const errors = attachPageHealth(page);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('http://127.0.0.1:5200/?theme=light#/caixa');
    await expect(page.getByText('Inadimplência', { exact: true })).toBeVisible();
    await expect(page.getByText('Previsão de caixa')).toBeVisible();
    await expect(page.getByText('Maiores atrasos')).toBeVisible();
    await assertPageRendered(page, errors);
    if (w < 500) await assertNoHorizontalOverflow(page);
    await page.getByRole('button', { name: /Exportar itens/ }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __csv?: string }).__csv)).toContain('Casa Lumen');
    await page.getByText('A pagar', { exact: true }).last().click();
    await expect(page.getByText('Energia Sul').first()).toBeVisible();
    await page.screenshot({ path: `/tmp/claude-1005/cashflow-${w}.png`, fullPage: true });
    expect(errors).toEqual([]);
  });
}
