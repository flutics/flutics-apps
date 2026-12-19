import { expect, test } from '@playwright/test';
import { attachPageHealth, assertPageRendered } from '../../../tools/screenshot-page';

const base = 'http://127.0.0.1:5203/';

function attachWorkflowHealth(page: import('@playwright/test').Page) {
  const errors = attachPageHealth(page);
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  return errors;
}

test('overview area links target real apps', async ({ page }) => {
  const errors = attachWorkflowHealth(page);
  await page.setViewportSize({ width: 1440, height: 844 });
  await page.goto(`${base}?theme=light#/overview`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);

  const links = page.locator('.cc-panel a[href], .cc-detail a[href]');
  const count = await links.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const href = await links.nth(i).getAttribute('href');
    expect(href, `link ${i}`).toBeTruthy();
    expect(href, `link ${i}`).not.toBe('#');
    expect(href!.trim()).not.toBe('');
    expect(href).toMatch(/\/apps\//);
  }
  expect(errors).toEqual([]);
});

test('error state shows retry on overview and alerts at mobile width', async ({ page }) => {
  for (const tab of ['overview', 'alerts']) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}?theme=light&state=error#/${tab}`);
    await page.waitForTimeout(400);
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  }
});

test('alerts open links have distinguishing aria-labels', async ({ page }) => {
  const errors = attachWorkflowHealth(page);
  await page.setViewportSize({ width: 1440, height: 844 });
  await page.goto(`${base}?theme=light#/alerts`);
  await page.waitForTimeout(500);
  await assertPageRendered(page, errors);
  const opens = page.getByRole('link', { name: /^Abrir / });
  expect(await opens.count()).toBeGreaterThan(0);
  const labels = await opens.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(new Set(labels).size).toBe(labels.length);
  expect(errors).toEqual([]);
});