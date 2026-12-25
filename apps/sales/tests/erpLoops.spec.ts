import { expect, test, type Page } from '@playwright/test';
import { attachPageHealth, assertNoHorizontalOverflow, assertPageRendered } from '../../../tools/screenshot-page';
import { ORDER_ID, QUOTE_ID } from './fixtures/sampleData';

const base = 'http://127.0.0.1:5202/';

async function open(page: Page, width: number, hash: string) {
  const errors = attachPageHealth(page);
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.addInitScript(() => {
    (window as unknown as { __openedUrls?: string[] }).__openedUrls = [];
    window.open = (url) => {
      (window as unknown as { __openedUrls?: string[] }).__openedUrls!.push(String(url));
      return null;
    };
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
  test(`${name}: accepting a quote creates one order and opens its invoice handoff`, async ({ page }) => {
    const errors = await open(page, width, `#/orcamentos/${QUOTE_ID}`);
    await page.getByRole('button', { name: 'Aceitar e gerar pedido' }).click();
    const confirm = page.locator('.ant-popconfirm');
    await expect(confirm.getByText('Aceitar e gerar o pedido?')).toBeVisible();
    await confirm.getByRole('button', { name: 'Gerar pedido' }).click();
    await expect.poll(async () => (await actions(page)).filter((a) => a.id === 'accept_quote')).toEqual([
      { id: 'accept_quote', args: { quote_id: QUOTE_ID, client_ref: expect.any(String) } },
    ]);
    await expect(page).toHaveURL(new RegExp(`#/pedidos/${ORDER_ID}`));
    await expect(page.getByText('PV-26-0142').first()).toBeVisible();
    await page.getByRole('button', { name: 'Faturar' }).click();
    const opened = await page.evaluate(() => (window as unknown as { __openedUrls?: string[] }).__openedUrls ?? []);
    expect(opened.some((u) => u.includes('/apps/billing') && u.includes(`/pedidos/${ORDER_ID}/faturar`))).toBe(true);
    if (width < 500) await assertNoHorizontalOverflow(page);
    expect(errors.filter((e) => !e.startsWith('Warning:'))).toEqual([]);
  });
}
