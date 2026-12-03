import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/screenshots/skeleton');
const base = 'http://127.0.0.1:5203/';
const tabs = ['overview', 'orders', 'alerts', 'analytics', 'automations', 'rules'];

async function open(page: Page, width: number, height: number, theme: string, tab: string) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width, height });
  await page.goto(`${base}?theme=${theme}#/${tab}`);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('heading', { name: 'Centro de comando' })).toBeVisible();
  return errors;
}

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

for (const [device, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]] as const) {
  for (const theme of ['light', 'dark']) {
    for (const tab of tabs) {
      test(`${device} ${theme} ${tab}`, async ({ page }) => {
        const errors = await open(page, width, height, theme, tab);
        expect(await noSideScroll(page)).toBe(true);
        await page.screenshot({ path: path.join(dir, `${device}-${theme}-${tab}.png`), fullPage: device === 'desktop' });
        expect(errors).toEqual([]);
      });
    }
  }
}

test('mobile full list', async ({ page }) => {
  await open(page, 390, 1100, 'light', 'overview');
  await page.screenshot({ path: path.join(dir, 'mobile-light-overview-full.png') });
});

for (const width of [320, 768, 1024, 1280]) {
  test(`overview fits ${width}px`, async ({ page }) => {
    const errors = await open(page, width, 900, 'light', 'overview');
    expect(await noSideScroll(page)).toBe(true);
    await page.screenshot({ path: path.join(dir, `width-${width}-overview.png`), fullPage: width >= 768 });
    expect(errors).toEqual([]);
  });
}

test('orbit selection and keyboard', async ({ page }) => {
  await open(page, 1440, 900, 'light', 'overview');
  const sales = page.getByRole('button', { name: /^Vendas e atendimento, crítico/ });
  await expect(sales).toHaveAttribute('aria-pressed', 'true');
  await sales.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: /^Faturamento/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Faturamento' })).toBeVisible();
});

test('overview says when the read fails or nothing is readable', async ({ page }) => {
  await page.goto(`${base}?state=error#/overview`);
  await expect(page.getByText('Não foi possível ler as áreas.')).toBeVisible();
  await page.goto(`${base}?state=locked#/overview`);
  await expect(page.getByText(/Você ainda não está nos grupos/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Atualizar' })).toBeVisible();
});

test('tabs navigate', async ({ page }) => {
  await open(page, 1440, 900, 'light', 'overview');
  await page.getByRole('link', { name: /Regras e políticas/ }).click();
  await expect(page.getByRole('heading', { name: 'Regras centrais' })).toBeVisible();
});

test('phone card opens and closes the sheet', async ({ page }) => {
  await open(page, 390, 844, 'light', 'overview');
  await expect(page.locator('.cc-orbit')).toHaveCount(0);
  await page.getByRole('button', { name: /^Estoque/ }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Estoque' })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(dir, 'mobile-light-sheet.png') });
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('order advances and automation pauses', async ({ page }) => {
  await open(page, 1440, 900, 'light', 'orders');
  await expect(page.getByRole('group', { name: 'Processo do pedido ao recebimento' })).toBeVisible();
  await page.getByRole('button', { name: /^Avançar PV-26-0418/ }).click();
  await expect(page.getByText(/PV-26-0418 segue para Em produção/)).toBeVisible();
  await page.getByRole('link', { name: /Automações/ }).click();
  const sw = page.getByRole('switch', { name: /Pausar Produção: intake_order_v1/ });
  await sw.click();
  await expect(page.getByRole('switch', { name: /Ativar Produção: intake_order_v1/ })).not.toBeChecked();
});
