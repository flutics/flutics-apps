import { expect, test } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';

for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  test(`fluxo de caixa e aging ${w}x${h}`, async ({ page }) => {
    const errors = attachPageHealth(page);
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.setViewportSize({ width: w, height: h });
    await page.goto('http://127.0.0.1:5200/?theme=light#/caixa');

    await expect(page.getByRole('heading', { name: 'Fluxo de caixa' })).toBeVisible();
    await expect(page.getByText('Previsão de caixa', { exact: true })).toBeVisible();
    await expect(page.getByText('Vencimentos (Aging)', { exact: true })).toBeVisible();
    await expect(page.getByText('Por cliente ou fornecedor', { exact: true })).toBeVisible();
    await expect(page.getByText('Previsão por faixa', { exact: true })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Saldo do período' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Saldo acumulado' })).toBeVisible();

    // Horizon selector changes the monthly forecast rows without errors.
    const forecastBody = page.locator('.ant-table').first().locator('tbody tr');
    await expect(page.getByRole('radio', { name: '90 dias' })).toBeChecked();
    const rows90 = await forecastBody.count();
    await page.getByText('30 dias', { exact: true }).click();
    await expect.poll(() => forecastBody.count()).toBeLessThan(rows90);
    await page.getByText('90 dias', { exact: true }).click();
    await expect.poll(() => forecastBody.count()).toBe(rows90);

    // Bucket click filters the customer/supplier drill-down, and clearing restores all parties.
    await expect(page.getByRole('row', { name: /Casa Lumen/ })).toBeVisible();
    await page.getByRole('button', { name: '61–90 dias', exact: true }).click();
    await expect(page.getByRole('row', { name: /Casa Lumen/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Galpões Curitiba/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Studio Aurora/ })).toHaveCount(0);
    await expect(page.getByRole('row', { name: /Energia Sul/ })).toHaveCount(0);

    await page.getByRole('button', { name: 'Ver todas' }).click();
    await expect(page.getByRole('row', { name: /Studio Aurora/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Energia Sul/ })).toBeVisible();

    await page.getByRole('button', { name: '1–30 dias', exact: true }).click();
    await expect(page.getByRole('row', { name: /Studio Aurora/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Energia Sul/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Casa Lumen/ })).toHaveCount(0);

    await page.getByRole('button', { name: 'Ver todas' }).click();
    await expect(page.getByRole('row', { name: /Casa Lumen/ })).toBeVisible();

    await assertPageRendered(page, errors);
    await assertNoHorizontalOverflow(page);

    await page.getByRole('button', { name: /Exportar itens/ }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __csv?: string }).__csv)).toContain('Casa Lumen');
    await page.getByRole('button', { name: /Exportar resumo/ }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __csv?: string }).__csv)).toContain('A vencer');
    expect(errors).toEqual([]);
  });
}
