import { expect, test } from '@playwright/test';
import { attachPageHealth, assertPageRendered } from '../../../tools/screenshot-page';
import { NOW } from './fixtures/sampleData';

const base = 'http://127.0.0.1:5310/';
const ARQ_CONVERSATION = '9c000000-0000-4000-8000-000000000007';

function attachWorkflowHealth(page: import('@playwright/test').Page) {
  const errors = attachPageHealth(page);
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  return errors;
}

async function load(page: import('@playwright/test').Page, hash: string) {
  const errors = attachWorkflowHealth(page);
  await page.clock.setFixedTime(new Date(NOW));
  await page.setViewportSize({ width: 1440, height: 844 });
  await page.goto(`${base}?theme=light${hash}`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);
  return errors;
}

test('conversation thread, channel error alert and CRM links', async ({ page }) => {
  const errors = await load(page, '#/');
  await page.getByRole('button', { name: /@contato\.arq/ }).click();
  await expect(page).toHaveURL(new RegExp(`#/conversas/${ARQ_CONVERSATION}`));
  await expect(page.getByText('Responder')).toBeVisible();
  await expect(page.getByText('Nota interna')).toBeVisible();
  await expect(page.getByText('Janela de 24 h encerrada')).toBeVisible();
  await expect(page.getByText('Studio Vereda', { exact: true }).first()).toBeVisible();

  await page.goto(`${base}?theme=light#/canais`);
  await page.reload();
  await page.waitForTimeout(400);
  await expect(page.getByText('Marcar como ativo')).toBeVisible();
  expect(errors).toEqual([]);
});